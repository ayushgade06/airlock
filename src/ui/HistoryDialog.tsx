import { ArrowLeft, Cloud, Cpu, Lock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DocumentRecord } from '../core/ledger';
import { taskById } from '../core/tasks';
import type { TaskId } from '../core/types';
import { loadLocal, type LocalRecord } from '../core/vault';
import type { Stored } from '../firebase/db';
import { Redacted, SignalBadge } from './primitives';

const fmt = (d: Date | null) => (d ? d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Pending sync');

export function HistoryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [docs, setDocs] = useState<Stored<DocumentRecord>[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<{ doc: Stored<DocumentRecord>; local: LocalRecord | null } | null>(null);

  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let unsub = () => {};
    import('../firebase/db').then(({ watchDocuments }) => {
      unsub = watchDocuments(setDocs, (e) => setErr(e.message));
    });
    return () => unsub();
  }, [open]);

  const openDoc = async (doc: Stored<DocumentRecord>) => setSel({ doc, local: await loadLocal(doc.id) });

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setSel(null);
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto h-[min(720px,calc(100dvh-32px))] w-[min(760px,calc(100vw-32px))] rounded-xl border border-line bg-surface p-0 text-ink shadow-md"
      aria-labelledby="history-title"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          {sel && (
            <button onClick={() => setSel(null)} className="rounded p-1 text-ink-2 hover:bg-sunken" aria-label="Back to list">
              <ArrowLeft className="size-4" />
            </button>
          )}
          <h2 id="history-title" className="font-semibold">{sel ? taskById(sel.doc.task as TaskId)?.label : 'History'}</h2>
          <button onClick={onClose} className="ml-auto rounded p-1 text-ink-3 hover:bg-sunken hover:text-ink" aria-label="Close">
            <X className="size-5" />
          </button>
        </header>
        <div className="flex-1 overflow-auto">
          {!sel ? (
            err ? (
              <p className="p-5 text-sm text-blocked">Could not load history: {err}</p>
            ) : docs === null ? (
              <div className="space-y-2 p-5">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-12" />)}</div>
            ) : docs.length === 0 ? (
              <p className="p-10 text-center text-sm text-ink-2">No documents yet. Runs you complete appear here.</p>
            ) : (
              <ul className="divide-y divide-line">
                {docs.map((d) => (
                  <li key={d.id}>
                    <button onClick={() => openDoc(d)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-sunken/60">
                      {d.route?.generateSource === 'in_cloud' ? <Cloud className="size-4 shrink-0 text-cloud" /> : <Cpu className="size-4 shrink-0 text-device" />}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{taskById(d.task as TaskId)?.label ?? d.task}</span>
                        <span className="block truncate font-mono text-xs text-ink-3">{d.title || 'On-device run: no text stored in the cloud'}</span>
                      </span>
                      <span className="shrink-0 text-xs text-ink-3">{fmt(d.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap gap-2">
                <SignalBadge signal={sel.doc.route?.generateSource === 'in_cloud' ? 'cloud' : 'device'} label={sel.doc.route?.generateSource === 'in_cloud' ? 'Generated in cloud (redacted)' : 'Generated on device'} />
                <span className="text-xs text-ink-3">{fmt(sel.doc.createdAt)}</span>
              </div>
              {sel.local?.finalText ? (
                <>
                  <p className="flex items-center gap-1.5 text-xs text-device"><Lock className="size-3.5" /> Restored from this device's encrypted vault</p>
                  <div className="whitespace-pre-wrap rounded-lg border border-line bg-paper p-4 text-[15px] leading-relaxed">{sel.local.finalText}</div>
                </>
              ) : (
                <>
                  <p className="rounded-md bg-sunken px-3 py-2 text-sm text-ink-2">The original is only on the device that created it. Showing the redacted copy stored in Firestore.</p>
                  <pre className="whitespace-pre-wrap rounded-lg border border-line bg-paper p-4 font-mono text-[12px] leading-relaxed">
                    <Redacted text={sel.doc.redactedOutput || '(no text stored)'} />
                  </pre>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
