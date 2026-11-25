import { Cpu, Download, FlaskConical, Regex } from 'lucide-react';
import { useMemo, useState } from 'react';
import evalSet from '../../eval/notes.json';
import { detectAll } from '../core/detector';
import { scoreNote, summarize, type EvalNote, type NoteScore, type Summary } from '../core/metrics';
import { ENTITY_TYPES } from '../core/types';
import { useApp } from '../state';
import { Button, cx, ProgressBar } from '../ui/primitives';

const NOTES = evalSet.notes as unknown as EvalNote[];
type Mode = 'pattern' | 'hybrid';
const pct = (x?: number) => (x === undefined ? '—' : `${Math.round(x * 100)}%`);

export default function Lab() {
  const { device, policy } = useApp();
  const [scores, setScores] = useState<Partial<Record<Mode, NoteScore[]>>>({});
  const [running, setRunning] = useState<Mode | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const sums = useMemo(() => Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, summarize(v!)])) as Partial<Record<Mode, Summary>>, [scores]);

  const run = async (mode: Mode) => {
    setRunning(mode);
    setError(null);
    setProgress(0);
    const out: NoteScore[] = [];
    try {
      const generate = mode === 'hybrid' ? (await import('../firebase/ai')).realModels(policy.cloudModelName, true).detect : null;
      for (let i = 0; i < NOTES.length; i++) {
        const n = NOTES[i];
        const t0 = performance.now();
        const r = await detectAll(n.text, generate, { enabled: policy.enabledEntityTypes });
        if (mode === 'hybrid' && !r.usedNano) throw new Error(r.nanoError ?? 'Gemini Nano did not run');
        out.push(scoreNote(n, r.entities, performance.now() - t0));
        setProgress((i + 1) / NOTES.length);
        setScores((s) => ({ ...s, [mode]: [...out] }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(null);
    }
  };

  const exportJson = () => {
    const payload = { date: new Date().toISOString(), notes: NOTES.length, userAgent: navigator.userAgent, summary: sums, scores };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    a.download = `results-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const rows: [string, (s?: Summary) => string][] = [
    ...ENTITY_TYPES.filter((t) => NOTES.some((n) => n.gold.some(([, gt]) => gt === t))).map(
      (t) => [`Recall · ${t}`, (s?: Summary) => (s?.byType[t] ? `${pct(s.byType[t]!.recall)} (${s.byType[t]!.detected}/${s.byType[t]!.gold})` : '—')] as [string, (s?: Summary) => string],
    ),
    ['Recall · all identifiers', (s) => (s ? `${pct(s.recall)}` : '—')],
    ['Precision', (s) => pct(s?.precision)],
    ['Leak rate (before review)', (s) => (s ? `${pct(s.leakRate)} (${s.leaked}/${s.gold})` : '—')],
    ['Avg time per note', (s) => (s ? `${Math.round(s.avgMs)} ms` : '—')],
  ];

  const misses = scores.hybrid ?? scores.pattern;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight">
          <FlaskConical className="size-5 text-brand" /> Eval lab
        </h1>
        <p className="max-w-3xl text-sm text-ink-2">
          How good is the detector, honestly? {NOTES.length} synthetic notes with hand-labelled identifiers ({NOTES.reduce((a, n) => a + n.gold.length, 0)} in total). Runs entirely in this
          browser; nothing is sent. <em>Leak rate</em> counts identifiers (or any surviving part of a person's name) still present after redaction, before human review.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => run('pattern')} loading={running === 'pattern'} disabled={!!running} icon={<Regex className="size-4" />}>
          Run patterns only
        </Button>
        <Button variant="device" onClick={() => run('hybrid')} loading={running === 'hybrid'} disabled={!!running || device !== 'available'} icon={<Cpu className="size-4" />}>
          Run Gemini Nano + patterns
        </Button>
        {device !== 'available' && <span className="text-xs text-review">Gemini Nano is not ready in this browser, so only the pattern baseline can run here.</span>}
        <Button variant="ghost" size="sm" className="ml-auto" onClick={exportJson} disabled={!Object.keys(scores).length || !!running} icon={<Download className="size-4" />}>
          Export results
        </Button>
      </div>

      {running && <ProgressBar value={progress} label={running === 'hybrid' ? 'Scanning notes with Gemini Nano on this device' : 'Scanning notes with patterns'} tone="device" />}
      {error && <p role="alert" className="rounded-lg bg-blocked-soft px-3 py-2 text-sm text-blocked">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-sm">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-ink-3">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Metric</th>
              <th className="px-4 py-2.5 font-semibold">Patterns only (Lite shield)</th>
              <th className="px-4 py-2.5 font-semibold text-device">Gemini Nano + patterns</th>
            </tr>
          </thead>
          <tbody className="tabular divide-y divide-line font-mono text-[13px]">
            {rows.map(([label, f]) => (
              <tr key={label} className={cx(label.startsWith('Leak') && 'bg-sunken/50')}>
                <td className="px-4 py-2 font-sans text-ink-2">{label}</td>
                <td className="px-4 py-2">{f(sums.pattern)}</td>
                <td className="px-4 py-2 text-device">{f(sums.hybrid)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {misses && (
        <section>
          <h2 className="mb-2 text-sm font-semibold">Missed before review ({scores.hybrid ? 'Gemini Nano + patterns' : 'patterns only'})</h2>
          <ul className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
            {misses.flatMap((s) => s.gold.filter((g) => g.leaked).map((g) => (
              <li key={s.id + g.text} className="flex gap-2">
                <span className="font-mono text-ink-3">{s.id}</span>
                <span className="font-medium">{g.text}</span>
                <span className="text-ink-3">{g.type}</span>
              </li>
            )))}
          </ul>
          <p className="mt-3 text-xs text-ink-3">These are exactly the cases the review step exists for. In the workspace, anything missed can be selected and redacted before sending.</p>
        </section>
      )}
    </div>
  );
}
