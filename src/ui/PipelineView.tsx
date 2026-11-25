import { AlertTriangle, ArrowRight, Check, ChevronDown, Cpu, Loader2, OctagonX, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { findLeaks } from '../core/guard';
import type { Stage } from '../core/pipeline';
import { placeholdersIn } from '../core/rehydrate';
import { route } from '../core/router';
import { estTokens } from '../core/tokens';
import type { PipelineApi } from '../hooks/usePipeline';
import { useApp } from '../state';
import { Button, cx, Kbd, Redacted, SignalBadge, type Signal } from './primitives';

const META: { id: Stage; label: string }[] = [
  { id: 'detect', label: 'Detect identifiers' },
  { id: 'review', label: 'Review' },
  { id: 'route', label: 'Route' },
  { id: 'generate', label: 'Generate' },
  { id: 'restore', label: 'Restore names' },
  { id: 'log', label: 'Log' },
];

const ms = (n?: number) => (n === undefined ? null : n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(1)} s`);

export function PipelineView({ api }: { api: PipelineApi }) {
  const { device, online, policy } = useApp();
  const plan = api.prepared?.plan;
  const predicted = useMemo(
    () =>
      api.text.trim()
        ? route({ task: api.task, text: api.text, device: device === 'checking' ? 'unavailable' : device, online, policy, override: api.keepOnDevice ? 'keep_on_device' : undefined })
        : null,
    [api.text, api.task, device, online, policy, api.keepOnDevice],
  );
  const shownPlan = plan ?? predicted;
  const timings = { ...api.prepared?.timings, ...api.result?.timings };

  const signalFor = (id: Stage): { signal: Signal; label?: string } => {
    const st = api.stages[id].status;
    if (st === 'error') return { signal: 'blocked' };
    if (st === 'skipped') return { signal: 'idle', label: 'Skipped' };
    switch (id) {
      case 'detect':
        if (st === 'idle') return { signal: 'idle' };
        return { signal: 'device', label: api.prepared?.usedNano ? 'Gemini Nano' : st === 'active' ? 'On this device' : 'Patterns, on device' };
      case 'review':
        return st === 'active' ? { signal: 'review' } : st === 'done' ? { signal: 'device', label: 'Confirmed' } : { signal: 'idle' };
      case 'route':
        if (!plan) return { signal: 'idle' };
        return plan.generate === 'device_raw'
          ? { signal: 'device', label: 'Stays on device' }
          : plan.generate === 'cloud_redacted'
            ? { signal: 'cloud', label: 'Redacted → cloud' }
            : plan.generate === 'queued'
              ? { signal: 'review', label: 'Queued (offline)' }
              : { signal: 'blocked' };
      case 'generate':
        if (api.result) return api.result.generateSource === 'in_cloud' ? { signal: 'cloud', label: `Cloud · ${api.result.model}` } : { signal: 'device', label: 'Gemini Nano' };
        if (st === 'active') return plan?.generate === 'device_raw' ? { signal: 'device', label: 'Gemini Nano' } : { signal: 'cloud', label: 'Cloud Gemini' };
        return { signal: 'idle' };
      case 'restore':
        return st === 'done' ? { signal: 'device', label: 'On this device' } : { signal: 'idle' };
      case 'log':
        if (st !== 'done') return { signal: 'idle', label: st === 'active' ? 'Saving…' : undefined };
        return api.result?.generateSource === 'in_cloud' ? { signal: 'cloud', label: 'Ledger receipt' } : { signal: 'device', label: 'No egress' };
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <ol className="divide-y divide-line" aria-live="polite" aria-label="Pipeline stages">
        {META.map((m, i) => {
          const st = api.stages[m.id];
          const sig = signalFor(m.id);
          const t = ms(timings[m.id]);
          const detail = st.detail ?? (m.id === 'route' && shownPlan && !plan ? `Plan: ${shownPlan.reasons[0]}` : undefined);
          return (
            <li key={m.id} className={cx('flex gap-3 px-4 py-3 transition-colors', st.status === 'active' && 'bg-sunken/60')}>
              <span
                className={cx(
                  'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border font-mono text-[11px]',
                  st.status === 'done' && 'border-transparent bg-ink text-paper',
                  st.status === 'active' && 'border-brand text-brand',
                  st.status === 'error' && 'border-transparent bg-blocked text-white',
                  (st.status === 'idle' || st.status === 'skipped') && 'border-line-2 text-ink-3',
                )}
                aria-hidden
              >
                {st.status === 'done' ? <Check className="size-3.5" /> : st.status === 'active' ? <Loader2 className="size-3.5 animate-spin" /> : st.status === 'error' ? <OctagonX className="size-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={cx('text-sm font-medium', st.status === 'idle' || st.status === 'skipped' ? 'text-ink-2' : 'text-ink')}>{m.label}</span>
                    <SignalBadge signal={sig.signal} label={sig.label} />
                  </div>
                  {t && <span className="tabular mt-1 shrink-0 font-mono text-[11px] text-ink-3">{t}</span>}
                </div>
                {detail && <p className="mt-1 text-[13px] leading-snug text-ink-2">{detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {api.preview && <Outbound api={api} />}

      <div className="mt-auto border-t border-line p-4">
        <Actions api={api} predictedCloud={shownPlan?.generate === 'cloud_redacted' || shownPlan?.generate === 'queued'} predictedBlocked={shownPlan?.generate === 'blocked'} />
      </div>
    </div>
  );
}

function Outbound({ api }: { api: PipelineApi }) {
  const p = api.preview!;
  const leaks = findLeaks(p.prompt, p.vault).length;
  const placeholders = placeholdersIn(p.prompt).length;
  return (
    <details className="group border-t border-line" open={api.phase === 'review'}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium hover:bg-sunken/50">
        <span>What leaves this device</span>
        <ChevronDown className="size-4 text-ink-3 transition-transform group-open:rotate-180" aria-hidden />
        <span className="ml-auto flex items-center gap-1.5 text-xs">
          <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold', leaks ? 'bg-blocked-soft text-blocked' : 'bg-device-soft text-device')}>
            <ShieldCheck className="size-3.5" aria-hidden />
            {leaks} identifiers
          </span>
        </span>
      </summary>
      <div className="px-4 pb-4">
        <dl className="mb-2 grid grid-cols-3 gap-2 text-center">
          {[
            [p.vault.length, 'kept on device'],
            [placeholders, 'placeholders'],
            [`~${estTokens(p.prompt)}`, 'tokens out'],
          ].map(([v, l]) => (
            <div key={String(l)} className="rounded-md bg-sunken px-2 py-1.5">
              <dt className="sr-only">{l}</dt>
              <dd className="tabular font-mono text-[15px] font-medium">{v}</dd>
              <dd className="text-[11px] text-ink-3">{l}</dd>
            </div>
          ))}
        </dl>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-paper p-3 font-mono text-[12px] leading-relaxed text-ink-2">
          <Redacted text={p.prompt} />
        </pre>
        <p className="mt-2 text-xs text-ink-3">Exact text handed to Firebase AI Logic. Checked by the egress guard before sending.</p>
      </div>
    </details>
  );
}

function Actions({ api, predictedCloud, predictedBlocked }: { api: PipelineApi; predictedCloud: boolean; predictedBlocked: boolean }) {
  const { online } = useApp();
  const plan = api.prepared?.plan;
  const err = api.error;
  return (
    <div className="space-y-3">
      {err && (
        <div role="alert" className={cx('rounded-lg px-3 py-2.5 text-sm', err.kind === 'review' ? 'bg-review-soft text-review' : 'bg-blocked-soft text-blocked')}>
          <p className="flex items-start gap-2 font-medium">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {err.message}
          </p>
          {err.found && (
            <p className="mt-1.5 pl-6 text-[13px]">
              Still present: {err.found.map((f) => <code key={f} className="mr-1 rounded bg-surface px-1 font-mono">{f}</code>)}
              <span className="block text-xs opacity-80">(shown only here, on this device)</span>
            </p>
          )}
        </div>
      )}

      {api.phase === 'review' && api.suspects.length > 0 && (
        <div className="rounded-lg border border-review/40 bg-review-soft p-3 text-sm text-review">
          <p className="font-medium">Second on-device pass found text that may still identify someone:</p>
          <p className="mt-1 flex flex-wrap gap-1">{api.suspects.map((s) => <code key={s} className="rounded bg-surface px-1 font-mono text-[12px] text-ink">{s}</code>)}</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="primary" onClick={api.redactSuspects}>Redact these</Button>
            <Button size="sm" variant="ghost" onClick={() => api.send({ ignoreSuspects: true })}>They are not identifying, send</Button>
          </div>
        </div>
      )}

      {api.phase === 'review' && plan?.requireManualReview && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-review/40 bg-review-soft p-3 text-sm text-review">
          <input type="checkbox" checked={api.reviewed} onChange={(e) => { api.setReviewed(e.target.checked); api.setError(null); }} className="mt-0.5 size-4 accent-[var(--review)]" />
          <span>
            <strong className="font-semibold">Lite shield.</strong> Patterns can miss names and places. I reviewed the highlighted text and redacted anything identifying.
          </span>
        </label>
      )}

      {api.phase === 'edit' || api.phase === 'preparing' ? (
        <>
          <Button
            variant={predictedCloud || !api.text.trim() ? 'primary' : 'device'}
            size="lg"
            className="w-full"
            loading={api.phase === 'preparing'}
            disabled={!api.text.trim() || predictedBlocked}
            onClick={api.start}
            icon={predictedCloud ? <ArrowRight className="size-4" /> : <Cpu className="size-4" />}
          >
            {api.phase === 'preparing' ? 'Scanning on this device…' : predictedCloud || !api.text.trim() ? 'Scan for identifiers' : 'Run on this device'}
          </Button>
          <p className="text-center text-xs text-ink-3">
            <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd>
            {predictedCloud ? ' · nothing is sent until you confirm' : ' · nothing leaves this machine'}
          </p>
        </>
      ) : api.phase === 'review' || (api.phase === 'running' && !api.result) ? (
        <>
          <Button
            variant="cloud"
            size="lg"
            className="w-full"
            loading={api.phase === 'running'}
            onClick={() => api.send()}
            icon={<Send className="size-4" />}
          >
            {api.phase === 'running' ? 'Working…' : plan?.generate === 'queued' || !online ? 'Queue redacted request' : 'Send redacted text to Gemini'}
          </Button>
          <p className="text-center text-xs text-ink-3">
            <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> · only the text above, with placeholders
          </p>
        </>
      ) : (
        <Button variant="secondary" size="lg" className="w-full" onClick={api.reset} icon={<RotateCcw className="size-4" />}>
          Start over with this note
        </Button>
      )}
    </div>
  );
}
