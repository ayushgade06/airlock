import { Cloud, Cpu, History, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router';
import { route } from '../core/router';
import { TASKS } from '../core/tasks';
import { usePipeline } from '../hooks/usePipeline';
import { SAMPLES } from '../samples';
import { useApp } from '../state';
import { EntityChips, EntityEditor } from '../ui/EntityEditor';
import { HistoryDialog } from '../ui/HistoryDialog';
import { OutputPanel } from '../ui/OutputPanel';
import { PipelineView } from '../ui/PipelineView';
import { Button, cx, Panel } from '../ui/primitives';

const ONBOARD_KEY = 'airlock.onboarded';
const safeGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

export default function Workspace() {
  const api = usePipeline();
  const { device, online, policy } = useApp();
  const { openShield } = useOutletContext<{ openShield: () => void }>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [onboard, setOnboard] = useState(() => !safeGet(ONBOARD_KEY));
  const dev = device === 'checking' ? 'unavailable' : device;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (api.phase === 'edit') api.start();
        else if (api.phase === 'review') api.send();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [api]);

  const loadSample = (id: string) => {
    const s = SAMPLES.find((x) => x.id === id)!;
    api.setText(s.text);
    api.setTaskId(s.task);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Workspace</h1>
          <p className="text-sm text-ink-2">Identifiers are found and replaced on this device. The cloud only ever sees placeholders.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setHistoryOpen(true)} icon={<History className="size-4" />}>
          History
        </Button>
      </div>

      {onboard && (
        <div className="rise relative grid gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm sm:grid-cols-[auto_1fr_1fr_1fr] sm:items-center sm:gap-5">
          <p className="text-sm font-semibold">Try it in three steps</p>
          {[
            ['1', 'Enable the on-device shield', dev === 'available' ? 'Done: Gemini Nano is ready.' : 'One-time download in Chrome.', dev !== 'available' && dev !== 'unsupported' && dev !== 'unavailable' ? openShield : undefined],
            ['2', 'Load a synthetic sample', 'Or paste your own (synthetic!) note.', () => loadSample('referral')],
            ['3', 'Scan, review, send', 'Watch what leaves the device.', undefined],
          ].map(([n, t, d, onClick]) => (
            <button
              key={n as string}
              onClick={onClick as (() => void) | undefined}
              disabled={!onClick}
              className="flex items-start gap-3 rounded-lg p-2 text-left enabled:hover:bg-sunken disabled:cursor-default"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft font-mono text-xs font-semibold text-brand">{n as string}</span>
              <span>
                <span className="block text-sm font-medium">{t as string}</span>
                <span className="block text-xs text-ink-2">{d as string}</span>
              </span>
            </button>
          ))}
          <button
            onClick={() => {
              setOnboard(false);
              safeSet(ONBOARD_KEY, '1');
            }}
            className="absolute right-2 top-2 rounded p-1 text-ink-3 hover:bg-sunken hover:text-ink"
            aria-label="Dismiss onboarding"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(330px,0.82fr)_minmax(0,1.1fr)]">
        <Panel
          title="Input"
          step="01"
          aside={
            <span className="hidden text-xs text-ink-3 sm:inline">
              {api.phase === 'edit' ? `${api.live.length} identifier(s) highlighted by patterns` : api.phase === 'review' ? 'Review mode' : ''}
            </span>
          }
        >
          <div className="space-y-4 p-4">
            <fieldset>
              <legend className="mb-2 text-[13px] font-medium text-ink-2">Document</legend>
              <div className="grid grid-cols-2 gap-2">
                {TASKS.map((t) => {
                  const plan = route({ task: t, text: api.text || 'x', device: dev, online, policy, override: api.keepOnDevice ? 'keep_on_device' : undefined });
                  const local = plan.generate === 'device_raw';
                  const selected = api.taskId === t.id;
                  return (
                    <label
                      key={t.id}
                      className={cx(
                        'relative flex cursor-pointer flex-col rounded-lg border px-3 py-2.5 transition-colors',
                        selected ? 'border-brand bg-brand-soft/60 ring-1 ring-brand' : 'border-line-2 hover:bg-sunken',
                        api.busy && 'pointer-events-none opacity-60',
                      )}
                    >
                      <input type="radio" name="task" value={t.id} checked={selected} onChange={() => api.setTaskId(t.id)} className="sr-only" />
                      <span className="text-sm font-medium">{t.label}</span>
                      <span className={cx('mt-1 inline-flex items-center gap-1 text-[12px] font-medium', plan.generate === 'blocked' ? 'text-blocked' : local ? 'text-device' : 'text-cloud')}>
                        {local ? <Cpu className="size-3" aria-hidden /> : <Cloud className="size-3" aria-hidden />}
                        {plan.generate === 'blocked' ? 'Unavailable offline' : local ? 'Runs on this device' : plan.generate === 'queued' ? 'Queued until online' : 'Cloud, redacted'}
                      </span>
                    </label>
                  );
                })}
              </div>
              {api.task.weight === 'heavy' && dev === 'available' && (
                <label className="mt-2 flex items-center gap-2 text-[13px] text-ink-2">
                  <input type="checkbox" checked={api.keepOnDevice} onChange={(e) => api.setKeepOnDevice(e.target.checked)} disabled={api.busy} className="size-4 accent-[var(--device)]" />
                  Keep this on device (zero egress, shorter and simpler output)
                </label>
              )}
            </fieldset>

            {api.phase === 'edit' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[13px] text-ink-2">Synthetic samples:</span>
                {SAMPLES.map((s) => (
                  <button key={s.id} onClick={() => loadSample(s.id)} className="h-7 rounded-md border border-line-2 bg-surface px-2.5 text-[13px] hover:bg-sunken">
                    {s.title}
                  </button>
                ))}
              </div>
            )}

            {api.phase !== 'edit' && api.prepared?.plan.requireManualReview && (
              <p className="rounded-lg bg-review-soft px-3 py-2 text-[13px] text-review">
                <strong>Lite shield:</strong> pattern detection only. Names, places and organisations may be missed. Select them and redact.
              </p>
            )}

            <EntityEditor api={api} />
            <p id="editor-help" className="sr-only">Highlighted text is detected locally as identifying information.</p>

            {api.phase !== 'edit' && api.prepared && api.prepared.plan.generate !== 'device_raw' && (
              <div className="border-t border-line pt-4">
                <p className="mb-2 text-[13px] font-medium text-ink-2">Will be replaced with placeholders</p>
                <EntityChips api={api} />
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Airlock" step="02" className="xl:sticky xl:top-20">
          <PipelineView api={api} />
        </Panel>

        <Panel title="Output" step="03" className="min-h-[420px]">
          <OutputPanel api={api} />
        </Panel>
      </div>

      <HistoryDialog open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </div>
  );
}
