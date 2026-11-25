import { CheckCircle2, Cpu, Download, ShieldAlert, ShieldCheck, Wifi, WifiOff, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useApp } from '../state';
import { Button, cx, Logo, ProgressBar, Toasts } from './primitives';

const NAV = [
  { to: '/', label: 'Workspace', end: true },
  { to: '/ledger', label: 'Egress ledger' },
  { to: '/lab', label: 'Eval lab' },
  { to: '/how', label: 'How it works' },
];

export function Shell() {
  const [shieldOpen, setShieldOpen] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
        <div className="mx-auto flex h-14 max-w-[1480px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-brand" aria-label="Airlock home">
            <Logo className="size-6" />
            <span className="text-[17px] font-semibold tracking-tight text-ink">Airlock</span>
          </Link>
          <nav aria-label="Main" className="ml-2 hidden items-center gap-0.5 md:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cx('rounded-md px-2.5 py-1.5 text-sm transition-colors', isActive ? 'bg-sunken font-medium text-ink' : 'text-ink-2 hover:text-ink')
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <NetworkPill />
            <DevicePill onOpen={() => setShieldOpen(true)} />
          </div>
        </div>
        <nav aria-label="Main (mobile)" className="flex gap-1 overflow-x-auto border-t border-line px-3 py-1.5 md:hidden">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => cx('shrink-0 rounded-md px-2.5 py-1 text-[13px]', isActive ? 'bg-sunken font-medium' : 'text-ink-2')}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-5 sm:px-6">
        <Outlet context={{ openShield: () => setShieldOpen(true) }} />
      </main>
      <Footer />
      <ShieldDialog open={shieldOpen} onClose={() => setShieldOpen(false)} />
      <Toasts />
    </div>
  );
}

function Footer() {
  const { appCheck, uid, policy } = useApp();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1480px] flex-col gap-2 px-4 py-4 text-xs text-ink-3 sm:flex-row sm:items-center sm:px-6">
        <p>Synthetic samples only. Airlock assists documentation; it does not provide medical advice. Not a compliance certification: the clinician reviews all output.</p>
        <div className="flex shrink-0 items-center gap-3 sm:ml-auto">
          <span className="inline-flex items-center gap-1" title={appCheck === 'error' ? 'App Check failed' : 'Firebase App Check'}>
            {appCheck === 'ok' ? <ShieldCheck className="size-3.5 text-device" /> : <ShieldAlert className={cx('size-3.5', appCheck === 'error' ? 'text-blocked' : 'text-ink-3')} />}
            App Check {appCheck === 'ok' ? 'verified' : appCheck === 'error' ? 'failed' : '…'}
          </span>
          <span className="font-mono" title="Remote Config policy version">policy {policy.version}</span>
          {uid && <span className="hidden font-mono lg:inline" title="Anonymous Firebase Auth uid">uid {uid.slice(0, 6)}…</span>}
          <Link to="/diag" className="underline-offset-2 hover:text-ink hover:underline">
            Diagnostics
          </Link>
        </div>
      </div>
    </footer>
  );
}

function NetworkPill() {
  const { online } = useApp();
  return (
    <span
      className={cx('hidden h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium sm:inline-flex', online ? 'border-line text-ink-2' : 'border-review bg-review-soft text-review')}
      role="status"
    >
      {online ? <Wifi className="size-3.5" aria-hidden /> : <WifiOff className="size-3.5" aria-hidden />}
      {online ? 'Online' : 'Offline'}
    </span>
  );
}

function DevicePill({ onOpen }: { onOpen: () => void }) {
  const { device, downloadProgress } = useApp();
  const map = {
    checking: { label: 'Checking device…', cls: 'border-line text-ink-3', dot: 'bg-ink-3' },
    unsupported: { label: 'Lite shield', cls: 'border-review/40 text-review', dot: 'bg-review' },
    unavailable: { label: 'Lite shield', cls: 'border-review/40 text-review', dot: 'bg-review' },
    downloadable: { label: 'Enable on-device shield', cls: 'border-brand bg-brand text-brand-ink', dot: 'bg-brand-ink' },
    downloading: {
      label: `Downloading Gemini Nano${downloadProgress !== null ? ` ${Math.round(downloadProgress * 100)}%` : '…'}`,
      cls: 'border-device/40 text-device',
      dot: 'bg-device pulse',
    },
    available: { label: 'Gemini Nano on device', cls: 'border-device/40 bg-device-soft text-device', dot: 'bg-device' },
  }[device];
  return (
    <button
      onClick={onOpen}
      className={cx('inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-[filter] hover:brightness-105', map.cls)}
      aria-label={`On-device model: ${map.label}. Open details.`}
    >
      <span className={cx('size-2 rounded-full', map.dot)} aria-hidden />
      {map.label}
    </button>
  );
}

function ShieldDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { device, downloadProgress, enableShield, shieldError } = useApp();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const busy = device === 'downloading' || downloadProgress !== null;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(520px,calc(100vw-32px))] rounded-xl border border-line bg-surface p-0 text-ink shadow-md"
      aria-labelledby="shield-title"
    >
      <div className="p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-device-soft text-device">
              <Cpu className="size-5" />
            </span>
            <div>
              <h2 id="shield-title" className="text-lg font-semibold">On-device shield</h2>
              <p className="text-sm text-ink-2">Gemini Nano, running inside Chrome on this machine</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-ink-3 hover:bg-sunken hover:text-ink" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <p className="text-[15px] leading-relaxed text-ink-2">
          Airlock uses Gemini Nano to find names, places and organisations in your notes <strong className="text-ink">before anything leaves this device</strong>. It also writes short
          documents fully offline.
        </p>

        {device === 'available' && (
          <p className="mt-5 flex items-center gap-2 rounded-lg bg-device-soft px-3 py-2.5 text-sm font-medium text-device">
            <CheckCircle2 className="size-4" /> Ready. Detection and light tasks run on this device.
          </p>
        )}

        {(device === 'downloadable' || busy) && device !== 'available' && (
          <div className="mt-5 space-y-4">
            <ul className="space-y-1.5 text-sm text-ink-2">
              <li>One-time download managed by Chrome (needs ~22 GB free disk).</li>
              <li>After that, the model works without a network connection.</li>
            </ul>
            {busy ? (
              <ProgressBar value={downloadProgress} label="Downloading Gemini Nano" tone="device" />
            ) : (
              <Button variant="device" size="lg" className="w-full" icon={<Download className="size-4" />} onClick={enableShield}>
                Download and enable
              </Button>
            )}
          </div>
        )}

        {(device === 'unsupported' || device === 'unavailable') && (
          <div className="mt-5 space-y-3 text-sm">
            <p className="rounded-lg bg-review-soft px-3 py-2.5 font-medium text-review">
              {device === 'unsupported' ? 'This browser has no built-in model.' : 'Chrome reports the on-device model is unavailable on this machine.'} You are on the Lite shield:
              pattern detection plus a mandatory human review before anything goes to the cloud.
            </p>
            <div className="text-ink-2">
              <p className="mb-1 font-medium text-ink">To enable the full shield</p>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Desktop Chrome 148+ (Windows 10/11, macOS 13+, Linux or ChromeOS).</li>
                <li>
                  In <code className="font-mono text-[13px]">chrome://flags</code>, enable <em>Gemma 4 for Built-in AI</em> and restart Chrome.
                </li>
                <li>Hardware: GPU with more than 4 GB VRAM, or 16 GB RAM and 4+ CPU cores; 22 GB free disk.</li>
              </ol>
            </div>
          </div>
        )}

        {shieldError && <p className="mt-4 rounded-lg bg-blocked-soft px-3 py-2 text-sm text-blocked">{shieldError}</p>}
      </div>
    </dialog>
  );
}
