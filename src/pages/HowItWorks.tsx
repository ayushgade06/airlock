import { ArrowDown, ArrowRight, Cloud, Cpu, Database, KeyRound, Lock, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx, SignalBadge } from '../ui/primitives';

function Node({ icon, title, body, tone }: { icon: ReactNode; title: string; body: string; tone: 'device' | 'cloud' | 'neutral' }) {
  return (
    <div className={cx('rounded-lg border bg-surface p-3 shadow-sm', tone === 'device' ? 'border-device/35' : tone === 'cloud' ? 'border-cloud/35' : 'border-line')}>
      <p className={cx('flex items-center gap-2 text-sm font-semibold', tone === 'device' ? 'text-device' : tone === 'cloud' ? 'text-cloud' : 'text-ink')}>
        {icon}
        {title}
      </p>
      <p className="mt-1 text-[13px] leading-snug text-ink-2">{body}</p>
    </div>
  );
}
const Arrow = () => (
  <div className="flex justify-center text-ink-3 lg:items-center" aria-hidden>
    <ArrowDown className="size-4 lg:hidden" />
    <ArrowRight className="hidden size-4 lg:block" />
  </div>
);

const MODES = [
  ['Detect identifiers', 'Raw note', 'ONLY_ON_DEVICE', 'device', 'Raw text must never fall back to the cloud. If Gemini Nano is missing, the call fails and Airlock uses patterns plus human review instead.'],
  ['Light task (summary, med list)', 'Raw note', 'ONLY_ON_DEVICE', 'device', 'Fits Gemini Nano: zero egress, works offline.'],
  ['Heavy task (referral, SOAP)', 'Redacted note', 'PREFER_IN_CLOUD', 'cloud', 'Cloud quality for long writing. If the network drops, the SDK falls back to Nano, which is harmless because the text is already redacted.'],
  ['Second-pass leak check', 'Redacted note', 'ONLY_ON_DEVICE', 'device', 'Nano re-reads the outbound text for anything that survived.'],
  ['Restore names', 'Model output', 'No model', 'device', 'Deterministic local substitution from the encrypted vault.'],
] as const;

export default function HowItWorks() {
  return (
    <article className="mx-auto max-w-5xl space-y-12 pb-10">
      <header className="max-w-3xl pt-4">
        <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.1em] text-brand">How Airlock works</p>
        <h1 className="text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-[42px]">The on-device model is the bouncer, not the backup.</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
          Clinicians could save hours with cloud AI, but only by pasting identifiable patient data into someone else's servers. On-device AI is private but too small for long
          documents. Airlock uses <strong className="text-ink">Firebase AI Logic hybrid inference</strong> to get both: Gemini Nano inside Chrome strips every identifier, cloud
          Gemini writes from placeholders, and the real names are restored on the clinician's machine.
        </p>
      </header>

      <section aria-labelledby="flow">
        <h2 id="flow" className="mb-4 text-lg font-semibold">The airlock</h2>
        <div className="rounded-2xl border border-line bg-sunken/50 p-4 sm:p-6">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="space-y-3 rounded-xl border-2 border-dashed border-device/40 p-3 lg:col-span-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-device">
                <Cpu className="size-4" /> This device (Chrome)
              </p>
              <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr]">
                <Node tone="neutral" icon={<UserRound className="size-4" />} title="Clinical note" body="Rahul Deshpande, ph +91 98201 44321, seen by Dr. Meera Kulkarni…" />
                <Arrow />
                <Node tone="device" icon={<Cpu className="size-4" />} title="Detect & review" body="Gemini Nano (JSON-constrained) + patterns find identifiers. You confirm." />
                <Node tone="device" icon={<Lock className="size-4" />} title="Vault" body="[PERSON_1] ↔ Rahul Deshpande. AES-GCM in IndexedDB, non-extractable key." />
                <Arrow />
                <Node tone="device" icon={<ShieldCheck className="size-4" />} title="Egress guard" body="Deterministic check: no vault value, alias, or reformatted number may leave." />
              </div>
            </div>
            <Arrow />
            <div className="space-y-3 rounded-xl border-2 border-dashed border-cloud/40 p-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-cloud">
                <Cloud className="size-4" /> Google Cloud
              </p>
              <Node tone="cloud" icon={<Cloud className="size-4" />} title="Gemini via AI Logic" body="Sees only “[PERSON_1] … [PHONE_1]”. App Check-attested." />
              <Node tone="neutral" icon={<Database className="size-4" />} title="Firestore ledger" body="Exact redacted payload per request. Append-only." />
            </div>
          </div>
          <p className="mt-4 text-center text-[13px] text-ink-2">The reply comes back with placeholders and is re-identified on the device. The cloud never holds the mapping.</p>
        </div>
      </section>

      <section aria-labelledby="modes">
        <h2 id="modes" className="mb-1 text-lg font-semibold">Inference mode is chosen per step, by what the data is</h2>
        <p className="mb-4 max-w-3xl text-sm text-ink-2">
          Airlock never uses <code className="font-mono text-[13px]">PREFER_ON_DEVICE</code>: when Gemini Nano is unavailable it silently falls back to the cloud, which would ship the
          raw note off-device. Every response's badge comes from the SDK's <code className="font-mono text-[13px]">inferenceSource</code>, not from what we intended.
        </p>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-ink-3">
              <tr>
                {['Step', 'Data', 'InferenceMode', 'Why'].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {MODES.map(([step, data, mode, sig, why]) => (
                <tr key={step} className="align-top">
                  <td className="px-4 py-3 font-medium">{step}</td>
                  <td className="px-4 py-3 text-ink-2">{data}</td>
                  <td className="px-4 py-3"><SignalBadge signal={sig} label={mode} /></td>
                  <td className="px-4 py-3 text-ink-2">{why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="inv" className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 id="inv" className="mb-3 text-lg font-semibold">Privacy invariants</h2>
          <ul className="space-y-3 text-sm text-ink-2">
            {[
              ['Raw text only runs ONLY_ON_DEVICE.', 'A raw-text result that reports a cloud source is discarded.'],
              ['Every outbound payload passes the egress guard.', 'Case, spacing and digit-format variants are all caught. Covered by unit and integration tests.'],
              ['Firestore stores redacted text only.', 'Rules enforce a closed schema, size caps, owner-only access and an append-only ledger with identifiersSent == 0.'],
              ['The vault never leaves the device.', 'Encrypted with a non-extractable WebCrypto key in IndexedDB.'],
              ['Lite shield fails closed.', 'Without Gemini Nano, nothing goes to the cloud until a human confirms the review.'],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-device" aria-hidden />
                <span><strong className="font-medium text-ink">{t}</strong> {d}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">Firebase underneath</h2>
          <ul className="space-y-3 text-sm text-ink-2">
            {[
              [<Cpu key="a" className="size-4" />, 'AI Logic', 'Three model roles, two hybrid modes, on-device structured output, initializeDeviceModel with download progress.'],
              [<KeyRound key="b" className="size-4" />, 'App Check', 'reCAPTCHA Enterprise on the hosted app; debug tokens only in development.'],
              [<UserRound key="c" className="size-4" />, 'Authentication', 'Anonymous sign-in scopes each browser’s data. Nothing personal is collected.'],
              [<Database key="d" className="size-4" />, 'Firestore', 'Redacted documents and the egress ledger, offline-persistent.'],
              [<SlidersHorizontal key="e" className="size-4" />, 'Remote Config', 'Cloud model name and privacy policy knobs, updated in real time without a redeploy.'],
            ].map(([icon, t, d]) => (
              <li key={t as string} className="flex gap-3">
                <span className="mt-0.5 text-brand">{icon}</span>
                <span><strong className="font-medium text-ink">{t}.</strong> {d}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-5 text-sm text-ink-2 shadow-sm">
        <h2 className="mb-2 text-base font-semibold text-ink">Honest limits</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>De-identification is assistive, not a guarantee. Detection can miss things; that is why review is part of the flow and the Eval lab measures misses openly.</li>
          <li>Airlock is designed around de-identification principles (e.g. HIPAA Safe Harbor's identifier list, India's DPDP Act). It is not a compliance certification.</li>
          <li>The clinician reviews all generated text. Airlock does not give medical advice.</li>
          <li>Gemini Nano needs desktop Chrome on capable hardware. Elsewhere Airlock runs as the Lite shield.</li>
        </ul>
      </section>
    </article>
  );
}
