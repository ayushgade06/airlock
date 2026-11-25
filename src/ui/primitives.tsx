import { Cloud, Cpu, Loader2, OctagonX, ScanEye, X } from 'lucide-react';
import { forwardRef, useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { placeholdersIn } from '../core/rehydrate';
import { useApp, type Tone } from '../state';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

// ---------- Button ----------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'device' | 'cloud';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-brand-ink shadow-sm hover:brightness-110 active:brightness-95',
  device: 'bg-device text-white shadow-sm hover:brightness-110 active:brightness-95 dark:text-[#06170d]',
  cloud: 'bg-cloud text-white shadow-sm hover:brightness-110 active:brightness-95 dark:text-[#0f0d2b]',
  secondary: 'bg-surface text-ink border border-line-2 shadow-sm hover:bg-sunken active:bg-line',
  ghost: 'text-ink-2 hover:text-ink hover:bg-sunken',
  danger: 'bg-surface text-blocked border border-line-2 hover:bg-blocked-soft',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-[background,filter,color,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' && 'h-8 px-2.5 text-[13px]',
        size === 'md' && 'h-9 px-3.5 text-sm',
        size === 'lg' && 'h-11 px-5 text-[15px]',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

// ---------- Signal badge: where something runs ----------
export type Signal = 'device' | 'cloud' | 'review' | 'blocked' | 'idle';
const SIGNAL: Record<Signal, { cls: string; icon: ReactNode; label: string }> = {
  device: { cls: 'bg-device-soft text-device', icon: <Cpu className="size-3.5" aria-hidden />, label: 'On this device' },
  cloud: { cls: 'bg-cloud-soft text-cloud', icon: <Cloud className="size-3.5" aria-hidden />, label: 'Cloud (redacted)' },
  review: { cls: 'bg-review-soft text-review', icon: <ScanEye className="size-3.5" aria-hidden />, label: 'Needs review' },
  blocked: { cls: 'bg-blocked-soft text-blocked', icon: <OctagonX className="size-3.5" aria-hidden />, label: 'Blocked' },
  idle: { cls: 'bg-sunken text-ink-3', icon: null, label: 'Waiting' },
};
export function SignalBadge({ signal, label, className }: { signal: Signal; label?: string; className?: string }) {
  const s = SIGNAL[signal];
  return (
    <span data-signal={signal} className={cx('inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-xs font-medium', s.cls, className)}>
      {s.icon}
      {label ?? s.label}
    </span>
  );
}

// ---------- Progress ----------
export function ProgressBar({ value, label, tone = 'brand' }: { value: number | null; label: string; tone?: 'brand' | 'device' }) {
  const pct = value === null ? null : Math.round(value * 100);
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-ink-2">
        <span>{label}</span>
        {pct !== null && <span className="tabular">{pct}%</span>}
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-sunken"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
      >
        <div
          className={cx('h-full rounded-full transition-[width] duration-300', tone === 'device' ? 'bg-device' : 'bg-brand', pct === null && 'skeleton w-1/3')}
          style={pct === null ? undefined : { width: `${Math.max(2, pct)}%` }}
        />
      </div>
    </div>
  );
}

// ---------- Tabs ----------
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: ReactNode; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const id = useId();
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 rounded-lg bg-sunken p-1">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          id={`${id}-${t.id}`}
          role="tab"
          aria-selected={value === t.id}
          tabIndex={value === t.id ? 0 : -1}
          disabled={t.disabled}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            const enabled = tabs.filter((x) => !x.disabled);
            const cur = enabled.findIndex((x) => x.id === value);
            const next = enabled[(cur + (e.key === 'ArrowRight' ? 1 : enabled.length - 1)) % enabled.length];
            onChange(next.id);
            document.getElementById(`${id}-${next.id}`)?.focus();
            void i;
          }}
          className={cx(
            'h-7 flex-1 rounded-md px-2.5 text-[13px] font-medium transition-colors disabled:opacity-40',
            value === t.id ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ---------- Panel ----------
export function Panel({ title, step, aside, children, className }: { title: string; step?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('flex min-w-0 flex-col rounded-xl border border-line bg-surface shadow-sm', className)} aria-label={title}>
      <header className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          {step && <span className="font-mono text-ink-3">{step}</span>}
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded border border-line-2 bg-sunken px-1 font-mono text-[11px] text-ink-2">{children}</kbd>
);

// ---------- Toasts ----------
const TONE: Record<Tone, string> = {
  info: 'border-line-2',
  device: 'border-device',
  cloud: 'border-cloud',
  review: 'border-review',
  blocked: 'border-blocked',
};
export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:left-auto" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx('rise pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border-l-4 bg-surface px-4 py-3 text-sm shadow-md', TONE[t.tone])}>
          <p className="flex-1">{t.msg}</p>
          <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="text-ink-3 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

// ---------- Placeholder-highlighted text ----------
const PH = /(\[\s*(?:PERSON|PLACE|ORG|DATE|PHONE|EMAIL|ID|URL)[\s_-]*\d+\s*\])/gi;
export function Redacted({ text, known }: { text: string; known?: Set<string> }) {
  return (
    <>
      {text.split(PH).map((part, i) =>
        i % 2 ? (
          <span key={i} className={cx('ph', known && !known.has(placeholdersIn(part)[0]) && 'ph-unknown')}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function Logo({ className }: { className?: string }) {
  // Two doors of an airlock, the inner one offset: data passes one gate at a time.
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="currentColor" />
      <rect x="7" y="6" width="3" height="12" rx="1.5" fill="var(--paper)" />
      <rect x="14" y="6" width="3" height="12" rx="1.5" fill="var(--paper)" opacity=".55" />
    </svg>
  );
}
