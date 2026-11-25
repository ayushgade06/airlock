import { Cpu, Hand, Pencil, Regex, Scissors } from 'lucide-react';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { normalize } from '../core/placeholders';
import type { Entity, EntityType } from '../core/types';
import type { PipelineApi } from '../hooks/usePipeline';
import { Button, cx, Kbd } from './primitives';

export const TYPE_LABEL: Record<EntityType, string> = {
  PERSON: 'Person',
  PLACE: 'Place',
  ORG: 'Organisation',
  DATE: 'Date',
  PHONE: 'Phone',
  EMAIL: 'Email',
  ID: 'ID number',
  URL: 'URL / IP',
};
const SOURCE_LABEL = { nano: 'Gemini Nano (on device)', pattern: 'Pattern (on device)', manual: 'Added by you' };

interface Segment {
  text: string;
  start: number;
  entity?: Entity;
}
function segments(text: string, entities: Entity[]): Segment[] {
  const out: Segment[] = [];
  let i = 0;
  for (const e of [...entities].sort((a, b) => a.start - b.start)) {
    if (e.start < i) continue;
    if (e.start > i) out.push({ text: text.slice(i, e.start), start: i });
    out.push({ text: text.slice(e.start, e.end), start: e.start, entity: e });
    i = e.end;
  }
  if (i < text.length) out.push({ text: text.slice(i), start: i });
  return out;
}

/** Plain textarea with a pixel-aligned highlight layer behind it (pattern detections, live). */
function LiveEditor({ api }: { api: PipelineApi }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const segs = useMemo(() => segments(api.text, api.live), [api.text, api.live]);
  useLayoutEffect(() => {
    const t = ta.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = Math.max(t.scrollHeight, 340) + 'px';
  }, [api.text]);
  return (
    <div className="relative rounded-lg border border-line-2 bg-paper focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
      <div aria-hidden className="editor-metrics pointer-events-none absolute inset-0 select-none text-transparent">
        {segs.map((s) => (s.entity ? <mark key={s.start} className={cx('ent', `ent-${s.entity.type}`)} style={{ color: 'transparent' }}>{s.text}</mark> : <Fragment key={s.start}>{s.text}</Fragment>))}
        {'\n'}
      </div>
      <textarea
        ref={ta}
        value={api.text}
        onChange={(e) => api.setText(e.target.value)}
        spellCheck={false}
        aria-label="Clinical note"
        aria-describedby="editor-help"
        placeholder={'Paste or type a clinical note…\n\nExample: "Patient: Rahul Deshpande, ph +91 98201 44321, seen 12/03/2026 by Dr. Meera Kulkarni…"'}
        className="editor-metrics relative block w-full resize-none overflow-hidden bg-transparent text-ink caret-brand outline-none placeholder:text-ink-3"
      />
    </div>
  );
}

function ReviewView({ api }: { api: PipelineApi }) {
  const box = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<{ start: number; end: number } | null>(null);
  const [type, setType] = useState<EntityType>('PERSON');
  const text = api.prepared?.text ?? '';
  const segs = useMemo(() => segments(text, api.entities), [text, api.entities]);

  useEffect(() => {
    const onSel = () => {
      const s = document.getSelection();
      if (!s || s.isCollapsed || !box.current || !box.current.contains(s.anchorNode) || !box.current.contains(s.focusNode)) return setSel(null);
      const r = s.getRangeAt(0);
      const off = (node: Node, o: number) => {
        const el = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element))?.closest<HTMLElement>('[data-o]');
        return el ? Number(el.dataset.o) + (node.nodeType === Node.TEXT_NODE ? o : 0) : null;
      };
      const a = off(r.startContainer, r.startOffset);
      const b = off(r.endContainer, r.endOffset);
      setSel(a !== null && b !== null && b > a ? { start: a, end: b } : null);
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  const redactSelection = useCallback(() => {
    if (!sel) return;
    api.addManual(sel.start, sel.end, type);
    document.getSelection()?.removeAllRanges();
    setSel(null);
  }, [sel, type, api]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        redactSelection();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [redactSelection]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="manual-type">Type for manual redaction</label>
        <select
          id="manual-type"
          value={type}
          onChange={(e) => setType(e.target.value as EntityType)}
          className="h-8 rounded-md border border-line-2 bg-surface px-2 text-[13px] text-ink"
        >
          {(Object.keys(TYPE_LABEL) as EntityType[]).map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
          ))}
        </select>
        <Button size="sm" variant={sel ? 'primary' : 'secondary'} disabled={!sel || api.busy} onClick={redactSelection} icon={<Scissors className="size-3.5" />}>
          Redact selection
        </Button>
        <span className="hidden text-xs text-ink-3 lg:inline">
          Select text, then <Kbd>Ctrl</Kbd>+<Kbd>Shift</Kbd>+<Kbd>R</Kbd>. Click a highlight to exclude it.
        </span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={api.backToEdit} disabled={api.busy} icon={<Pencil className="size-3.5" />}>
          Edit text
        </Button>
      </div>
      <div ref={box} className="editor-metrics max-h-[62vh] min-h-[340px] overflow-auto rounded-lg border border-line-2 bg-paper text-ink" aria-label="Detected identifiers">
        {segs.map((s) =>
          s.entity ? (
            <mark
              key={s.start}
              data-o={s.start}
              role="button"
              tabIndex={0}
              aria-pressed={s.entity.enabled}
              title={`${TYPE_LABEL[s.entity.type]} · ${SOURCE_LABEL[s.entity.source]} · ${s.entity.enabled ? 'will be redacted (click to keep)' : 'kept as-is (click to redact)'}`}
              onClick={() => api.toggleValue(s.entity!.text)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), api.toggleValue(s.entity!.text))}
              className={cx('ent cursor-pointer text-ink transition-colors', s.entity.enabled ? `ent-${s.entity.type}` : 'ent-off')}
            >
              {s.text}
            </mark>
          ) : (
            <span key={s.start} data-o={s.start}>{s.text}</span>
          ),
        )}
      </div>
    </div>
  );
}

/** Unique detected values grouped by type, each a toggle that applies to all occurrences. */
export function EntityChips({ api }: { api: PipelineApi }) {
  const groups = useMemo(() => {
    const byType = new Map<EntityType, Map<string, { text: string; count: number; enabled: boolean; source: Entity['source'] }>>();
    for (const e of api.entities) {
      const m = byType.get(e.type) ?? new Map();
      const k = normalize(e.text);
      const cur = m.get(k);
      m.set(k, { text: cur?.text ?? e.text, count: (cur?.count ?? 0) + 1, enabled: cur ? cur.enabled : e.enabled, source: cur?.source ?? e.source });
      byType.set(e.type, m);
    }
    return [...byType.entries()].map(([type, m]) => ({ type, items: [...m.values()] }));
  }, [api.entities]);
  if (!groups.length) return <p className="text-sm text-ink-3">No identifiers detected. Select any identifying text above and redact it manually.</p>;
  const Icon = { nano: Cpu, pattern: Regex, manual: Hand };
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.type}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{TYPE_LABEL[g.type]}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.items.map((it) => {
              const I = Icon[it.source];
              return (
                <button
                  key={it.text}
                  onClick={() => api.toggleValue(it.text)}
                  aria-pressed={it.enabled}
                  disabled={api.busy}
                  title={`${SOURCE_LABEL[it.source]}. ${it.enabled ? 'Click to keep this value in the text.' : 'Click to redact it again.'}`}
                  className={cx(
                    'inline-flex h-7 max-w-full items-center gap-1.5 rounded-md border px-2 text-[13px] transition-colors',
                    it.enabled ? `ent-${g.type} border-transparent text-ink` : 'border-line-2 text-ink-3 line-through',
                  )}
                >
                  <I className="size-3 shrink-0 opacity-70" aria-hidden />
                  <span className="truncate">{it.text}</span>
                  {it.count > 1 && <span className="font-mono text-[11px] opacity-70">×{it.count}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function EntityEditor({ api }: { api: PipelineApi }) {
  return api.phase === 'edit' || !api.prepared || api.prepared.plan.generate === 'device_raw' ? <LiveEditor api={api} /> : <ReviewView api={api} />;
}
