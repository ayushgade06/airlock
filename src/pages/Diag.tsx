import { Activity } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { taskById } from '../core/tasks';
import { getEvents, subscribeLog } from '../lib/log';
import { useApp } from '../state';
import { Button, SignalBadge } from '../ui/primitives';

type Out = { text?: string; source?: string; ms?: number; error?: string };
const SYNTH = 'Patient: Asha Rao seen in Pune by Dr. Vivek Menon for knee pain.';

/** Smoke tests for each AI Logic model role, with honest provenance. */
export default function Diag() {
  const app = useApp();
  const events = useSyncExternalStore(subscribeLog, () => getEvents().length);
  void events;
  const [out, setOut] = useState<Record<string, Out>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const test = async (id: 'detect' | 'local' | 'cloud') => {
    setBusy(id);
    const t0 = performance.now();
    try {
      const { realModels, describeAIError } = await import('../firebase/ai');
      const m = realModels(app.policy.cloudModelName, true);
      try {
        const r =
          id === 'detect'
            ? await m.detect!(`Text:\n"""\n${SYNTH}\n"""`)
            : id === 'local'
              ? await m.local('Summarise in one sentence: ' + SYNTH, taskById('patient_summary'))
              : await m.cloud('Reply with one short sentence confirming you received this: [PERSON_1] seen in [PLACE_1].', taskById('referral_letter'));
        setOut((o) => ({ ...o, [id]: { text: r.text, source: r.source, ms: performance.now() - t0 } }));
      } catch (e) {
        setOut((o) => ({ ...o, [id]: { error: describeAIError(e), ms: performance.now() - t0 } }));
      }
    } finally {
      setBusy(null);
    }
  };

  const rows = [
    ['detect', 'Detector', 'ONLY_ON_DEVICE · JSON-constrained', 'synthetic raw text'],
    ['local', 'Local writer', 'ONLY_ON_DEVICE', 'synthetic raw text'],
    ['cloud', 'Cloud writer', `PREFER_IN_CLOUD · ${app.policy.cloudModelName}`, 'placeholder text only'],
  ] as const;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight"><Activity className="size-5 text-brand" /> Diagnostics</h1>
        <p className="text-sm text-ink-2">Exercise each Firebase AI Logic model role directly. Sources shown are read from the SDK's <code className="font-mono">inferenceSource</code>.</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        {[
          ['On-device model', app.device],
          ['Network', app.online ? 'online' : 'offline'],
          ['App Check', app.appCheck + (app.appCheckError ? ` (${app.appCheckError.slice(0, 60)})` : '')],
          ['Policy', app.policy.version],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-surface p-3">
            <dt className="text-xs text-ink-3">{k}</dt>
            <dd className="mt-0.5 break-words font-mono text-[13px]">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="divide-y divide-line rounded-xl border border-line bg-surface shadow-sm">
        {rows.map(([id, name, mode, data]) => {
          const o = out[id];
          return (
            <div key={id} className="grid gap-3 p-4 md:grid-cols-[220px_1fr]">
              <div>
                <p className="font-medium">{name}</p>
                <p className="font-mono text-xs text-ink-3">{mode}</p>
                <p className="text-xs text-ink-3">Input: {data}</p>
                <Button size="sm" className="mt-2" loading={busy === id} disabled={!!busy} onClick={() => test(id)}>Run test</Button>
              </div>
              <div className="min-w-0 text-sm">
                {!o ? (
                  <p className="text-ink-3">Not run yet.</p>
                ) : (
                  <>
                    <div className="mb-1.5 flex items-center gap-2">
                      {o.error ? <SignalBadge signal="blocked" label="Error" /> : <SignalBadge signal={o.source === 'in_cloud' ? 'cloud' : 'device'} label={o.source} />}
                      <span className="font-mono text-xs text-ink-3">{Math.round(o.ms ?? 0)} ms</span>
                    </div>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md bg-sunken p-2 font-mono text-[12px]">{o.error ?? o.text}</pre>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Recent events (local only, last 50)</h2>
        <ol className="max-h-80 overflow-auto rounded-xl border border-line bg-surface p-3 font-mono text-[12px]">
          {[...getEvents()].reverse().map((e, i) => (
            <li key={i} className="flex gap-3 py-0.5">
              <span className="shrink-0 text-ink-3">{new Date(e.t).toLocaleTimeString()}</span>
              <span className="shrink-0 font-medium">{e.event}</span>
              <span className="truncate text-ink-2">{e.data === undefined ? '' : JSON.stringify(e.data)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
