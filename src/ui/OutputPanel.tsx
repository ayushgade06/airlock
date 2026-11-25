import { Check, Copy, Cpu, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PLACEHOLDER_RE, placeholdersIn } from '../core/rehydrate';
import type { RunResult, VaultEntry } from '../core/types';
import type { PipelineApi } from '../hooks/usePipeline';
import { Button, cx, Redacted, Tabs } from './primitives';

type Tab = 'final' | 'cloud' | 'integrity';

/** Final text with restored identifiers subtly underlined (rendered from the redacted output). */
function Restored({ result, vault }: { result: RunResult; vault: VaultEntry[] }) {
  const parts = useMemo(() => {
    if (!result.redactedOutput) return null;
    const map = new Map(vault.map((v) => [v.placeholder, v.original]));
    const out: { t: string; restored?: boolean }[] = [];
    let last = 0;
    for (const m of result.redactedOutput.matchAll(PLACEHOLDER_RE)) {
      out.push({ t: result.redactedOutput.slice(last, m.index) });
      const orig = map.get(placeholdersIn(m[0])[0]);
      out.push(orig ? { t: orig, restored: true } : { t: m[0] });
      last = m.index! + m[0].length;
    }
    out.push({ t: result.redactedOutput.slice(last) });
    return out;
  }, [result, vault]);
  if (!parts) return <>{result.finalText}</>;
  return <>{parts.map((p, i) => (p.restored ? <span key={i} className="restored" title="Restored on this device">{p.t}</span> : p.t))}</>;
}

function MedTable({ json }: { json: string }) {
  let meds: { name?: string; dose?: string; frequency?: string; notes?: string }[] | null = null;
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed?.medications)) meds = parsed.medications;
  } catch {
    /* show raw */
  }
  if (!meds) return <pre className="whitespace-pre-wrap font-mono text-[13px]">{json}</pre>;
  if (!meds.length) return <p className="text-sm text-ink-2">No medications found in the note.</p>;
  return (
    <div>
      <table className="w-full border-collapse text-left text-sm [overflow-wrap:anywhere]">
        <thead>
          <tr className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-ink-3">
            {['Medication', 'Dose', 'Frequency', 'Notes'].map((h) => <th key={h} className="py-2 pr-3 font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {meds.map((m, i) => (
            <tr key={i} className="rise border-b border-line/70 align-top" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="py-2 pr-3 font-medium">{m.name}</td>
              <td className="py-2 pr-3 font-mono text-[13px]">{m.dose || '—'}</td>
              <td className="py-2 pr-3">{m.frequency || '—'}</td>
              <td className="py-2 pr-3 text-ink-2">{m.notes || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OutputPanel({ api }: { api: PipelineApi }) {
  const [tab, setTab] = useState<Tab>('final');
  const [copied, setCopied] = useState(false);
  const r = api.result;
  const running = api.phase === 'running' && !r;
  const known = useMemo(() => new Set(api.vault.map((v) => v.placeholder)), [api.vault]);

  if (!r)
    return (
      <div className="flex flex-1 flex-col p-5">
        {running ? (
          <div className="space-y-3" aria-label="Generating">
            {[92, 80, 86, 60, 74, 40].map((w, i) => <div key={i} className="skeleton h-3.5" style={{ width: `${w}%` }} />)}
          </div>
        ) : (
          <div className="m-auto max-w-[300px] py-10 text-center">
            <span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-sunken text-ink-3">
              <FileText className="size-5" />
            </span>
            <p className="font-medium">Your document appears here</p>
            <p className="mt-1 text-sm text-ink-2">With real names restored on this device. You can always inspect exactly what the cloud saw.</p>
          </div>
        )}
      </div>
    );

  const copy = async () => {
    await navigator.clipboard.writeText(r.finalText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const cloud = r.generateSource === 'in_cloud' || !!r.payload;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <Tabs<Tab>
            label="Output views"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'final', label: 'Final' },
              { id: 'cloud', label: 'What the cloud saw' },
              { id: 'integrity', label: 'Integrity' },
            ]}
          />
        </div>
      </div>

      {tab === 'final' && (
        <div className="rise relative flex-1 p-5">
          <Button size="sm" variant="secondary" className="absolute right-4 top-4" onClick={copy} icon={copied ? <Check className="size-3.5 text-device" /> : <Copy className="size-3.5" />}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
          {api.task.output === 'json' ? (
            <div className="pt-10"><MedTable json={r.finalText} /></div>
          ) : (
            <div className="whitespace-pre-wrap pr-16 text-[15px] leading-relaxed">
              <Restored result={r} vault={api.vault} />
            </div>
          )}
          {r.integrity && r.integrity.unknown.length > 0 && (
            <p className="mt-4 rounded-md bg-review-soft px-3 py-2 text-sm text-review">
              The model produced {r.integrity.unknown.length} placeholder(s) that do not exist ({r.integrity.unknown.join(', ')}). Check those spots before using this text.
            </p>
          )}
        </div>
      )}

      {tab === 'cloud' && (
        <div className="rise flex-1 p-5">
          {!cloud ? (
            <div className="flex items-start gap-3 rounded-lg bg-device-soft p-4 text-device">
              <Cpu className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-semibold">Nothing was sent.</p>
                <p className="text-sm">This ran on Gemini Nano on this device. No network request carried your note.</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {[
                ['Sent to ' + (r.generateSource === 'in_cloud' ? 'cloud Gemini' : 'Gemini (fell back on device)'), r.payload ?? ''],
                ['Received', r.redactedOutput ?? ''],
              ].map(([title, body]) => (
                <div key={title} className="min-w-0">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{title}</p>
                  <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-paper p-3 font-mono text-[12px] leading-relaxed">
                    <Redacted text={body} known={known} />
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'integrity' && (
        <div className="rise flex-1 space-y-4 p-5 text-sm">
          <dl className="grid grid-cols-2 gap-3">
            {[
              ['Detection', r.detectSource === 'on_device' ? 'Gemini Nano + patterns (on device)' : r.detectSource === 'pattern' ? 'Patterns only (on device)' : 'Not needed'],
              ['Generation', r.generateSource === 'in_cloud' ? `Cloud · ${r.model}` : 'Gemini Nano · on device'],
              ['inferenceSource', r.generateSource],
              ['Identifiers kept local', String(api.vault.length)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-md bg-sunken px-3 py-2">
                <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-3">{k}</dt>
                <dd className={cx('mt-0.5 font-medium', k === 'inferenceSource' && 'font-mono')}>{v}</dd>
              </div>
            ))}
          </dl>
          {r.integrity ? (
            <div className="space-y-2">
              <Row label="Restored" items={r.integrity.used} tone="device" />
              <Row label="Unknown (model invented)" items={r.integrity.unknown} tone="review" empty="None" />
              <Row label="Not referenced in output" items={r.integrity.missing} tone="muted" empty="None" />
            </div>
          ) : (
            <p className="text-ink-2">No placeholders were used: the raw note never left this device.</p>
          )}
          <p className="text-xs text-ink-3">Provenance comes from the SDK's <code className="font-mono">response.inferenceSource</code>, not from what Airlock intended.</p>
        </div>
      )}
    </div>
  );
}

function Row({ label, items, tone, empty = '—' }: { label: string; items: string[]; tone: 'device' | 'review' | 'muted'; empty?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className="w-48 shrink-0 text-ink-2">{label}</span>
      {items.length ? (
        items.map((p) => (
          <code key={p} className={cx('rounded px-1.5 font-mono text-[12px]', tone === 'device' ? 'bg-device-soft text-device' : tone === 'review' ? 'bg-review-soft text-review' : 'bg-sunken text-ink-3')}>
            {p}
          </code>
        ))
      ) : (
        <span className="text-ink-3">{empty}</span>
      )}
    </div>
  );
}
