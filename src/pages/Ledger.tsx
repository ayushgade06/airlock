import { ChevronRight, Download, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { LedgerEvent } from '../core/ledger';
import { taskById } from '../core/tasks';
import type { TaskId } from '../core/types';
import type { Stored } from '../firebase/db';
import { Button, cx, Redacted } from '../ui/primitives';

export default function Ledger() {
  const [rows, setRows] = useState<Stored<LedgerEvent>[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let unsub = () => {};
    import('../firebase/db').then(({ watchLedger }) => (unsub = watchLedger(setRows, (e) => setErr(e.message))));
    return () => unsub();
  }, []);

  const totals = useMemo(() => {
    const r = rows ?? [];
    return {
      calls: r.length,
      chars: r.reduce((a, x) => a + (x.charsSent ?? 0), 0),
      redacted: r.reduce((a, x) => a + (x.identifiersRedacted ?? 0), 0),
      sent: r.reduce((a, x) => a + (x.identifiersSent ?? 0), 0),
    };
  }, [rows]);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `airlock-ledger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Egress ledger</h1>
          <p className="max-w-2xl text-sm text-ink-2">
            A receipt for every request that actually ran in the cloud, with the exact text that left this device. Append-only: Firestore rules reject edits, deletes, and any
            receipt that reports an identifier.
          </p>
        </div>
        <Button size="sm" onClick={exportJson} disabled={!rows?.length} icon={<Download className="size-4" />}>
          Export JSON
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Cloud requests', totals.calls, ''],
          ['Characters sent', totals.chars.toLocaleString(), ''],
          ['Identifiers redacted', totals.redacted, ''],
          ['Identifiers sent', totals.sent, totals.sent === 0 ? 'device' : 'blocked'],
        ].map(([label, value, tone]) => (
          <div key={label as string} className={cx('rounded-xl border bg-surface p-4 shadow-sm', tone === 'device' ? 'border-device/40' : 'border-line')}>
            <dt className="text-[12px] font-medium text-ink-2">{label}</dt>
            <dd className={cx('tabular mt-1 flex items-center gap-2 font-mono text-[28px] font-medium leading-none', tone === 'device' && 'text-device', tone === 'blocked' && 'text-blocked')}>
              {rows === null ? <span className="skeleton inline-block h-7 w-12" /> : value}
              {tone === 'device' && rows !== null && <ShieldCheck className="size-5" aria-label="verified by egress guard" />}
            </dd>
          </div>
        ))}
      </dl>

      <section className="rounded-xl border border-line bg-surface shadow-sm" aria-label="Receipts">
        {err ? (
          <p className="p-6 text-sm text-blocked">Could not load the ledger: {err}</p>
        ) : rows === null ? (
          <div className="space-y-2 p-4">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="mb-3 grid size-12 place-items-center rounded-full bg-device-soft text-device">
              <ShieldCheck className="size-6" />
            </span>
            <p className="font-medium">Nothing has left this device yet.</p>
            <p className="mt-1 text-sm text-ink-2">On-device runs never create a receipt, because no request is made.</p>
          </div>
        ) : (
          <ol className="divide-y divide-line">
            {rows.map((r) => {
              const isOpen = open === r.id;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => setOpen(isOpen ? null : r.id)}
                    aria-expanded={isOpen}
                    className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 text-left hover:bg-sunken/50 sm:grid-cols-[auto_1.2fr_1fr_auto_auto]"
                  >
                    <ChevronRight className={cx('size-4 text-ink-3 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{taskById(r.task as TaskId)?.label ?? r.task}</span>
                      <span className="block text-xs text-ink-3">{r.createdAt ? r.createdAt.toLocaleString() : 'Pending sync'}</span>
                    </span>
                    <span className="hidden font-mono text-xs text-ink-2 sm:block">{r.model}</span>
                    <span className="tabular hidden text-right font-mono text-xs text-ink-2 sm:block">
                      {r.charsSent.toLocaleString()} chars · {r.placeholdersSent} placeholders
                    </span>
                    <span className="rounded-full bg-device-soft px-2 py-0.5 text-xs font-semibold text-device">{r.identifiersSent} identifiers</span>
                  </button>
                  {isOpen && (
                    <div className="rise space-y-2 px-4 pb-4 sm:pl-11">
                      <p className="text-xs text-ink-3">
                        Exact payload · inferenceSource <code className="font-mono">{r.inferenceSource}</code> · policy <code className="font-mono">{r.policyVersion}</code> · {r.identifiersRedacted} identifiers
                        kept on device
                      </p>
                      <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-paper p-3 font-mono text-[12px] leading-relaxed">
                        <Redacted text={r.payload} />
                      </pre>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
