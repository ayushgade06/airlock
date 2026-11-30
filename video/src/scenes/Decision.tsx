import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {Backdrop, Kicker, Reveal, Source, useIn, useOut} from '../ui';
import {C, F, ease} from '../theme';
import {L, W} from '../timeline';

// 1:30–1:52 — THE decision. CLAIM → EVIDENCE → VERDICT on why PREFER_ON_DEVICE is unsafe for raw text,
// then the per-step rule as implemented in src/firebase/ai.ts. Typeset from the code and the README; nothing invented.
const Card: React.FC<{at: number; k: string; tone?: string; children: React.ReactNode}> = ({at, k, tone = C.ink, children}) => {
	const p = useIn(at, 18);
	return (
		<div
			style={{
				width: 500,
				height: 330,
				boxSizing: 'border-box',
				background: C.surface,
				border: `1.5px solid ${C.line2}`,
				borderTop: `6px solid ${tone}`,
				borderRadius: 14,
				padding: '28px 32px',
				opacity: p,
				translate: `0 ${(1 - p) * 26}px`,
				boxShadow: '0 24px 60px -20px rgba(60,50,30,0.22)',
			}}
		>
			<div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 19, letterSpacing: '0.2em', color: C.ink3}}>{k}</div>
			<div style={{marginTop: 22}}>{children}</div>
		</div>
	);
};

const Row: React.FC<{at: number; data: string; mode: string; tone: string; soft: string; why: string}> = ({at, data, mode, tone, soft, why}) => {
	const p = useIn(at, 18);
	return (
		<div style={{display: 'flex', alignItems: 'center', gap: 34, opacity: p, translate: `${(1 - p) * -30}px 0`}}>
			<div style={{width: 380, fontFamily: F.text, fontWeight: 600, fontSize: 46, color: C.ink}}>{data}</div>
			<div style={{fontSize: 46, color: C.ink3}}>→</div>
			<div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 40, color: tone, background: soft, border: `2px solid ${tone}`, borderRadius: 10, padding: '10px 22px', width: 470, textAlign: 'center'}}>{mode}</div>
			<div style={{fontFamily: F.text, fontSize: 28, color: C.ink2, width: 420, lineHeight: 1.3}}>{why}</div>
		</div>
	);
};

export const Decision: React.FC = () => {
	const f = useCurrentFrame();
	const d2 = L('d2');
	const d3 = L('d3');
	const out1 = useOut(d2 - 10, 12);
	const out2 = useOut(d3 - 10, 12);
	const in2 = useIn(d2 - 6, 10);
	const ev = W('d2', 'nano') - 4;
	const v = W('d2', 'raw') - 6;
	const stamp = interpolate(f, [v, v + 9], [1.6, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
	return (
		<AbsoluteFill>
			<Backdrop />
			<Kicker n="04">THE DECISION</Kicker>
			<Source>{'src/firebase/ai.ts · @firebase/ai 3.1.0'}</Source>

			{/* d1 — the idea */}
			<AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', opacity: out1, paddingBottom: 60}}>
				<div style={{fontFamily: F.text, fontWeight: 700, fontSize: 104, lineHeight: 1.08, color: C.ink, textAlign: 'center', letterSpacing: '-0.02em'}}>
					<Reveal at={W('d1', 'on-device') - 4}>The on-device model is</Reveal>
					<br />
					<Reveal at={W('d1', 'bouncer') - 4} style={{color: C.device}}>
						the bouncer,
					</Reveal>{' '}
					<Reveal at={W('d1', 'not') - 4} style={{color: C.ink3}}>
						not the backup.
					</Reveal>
				</div>
			</AbsoluteFill>

			{/* d2 — claim → evidence → verdict */}
			<AbsoluteFill style={{opacity: Math.min(out2, in2)}}>
				<div style={{position: 'absolute', left: 120, right: 120, top: 250, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
					<Card at={d2} k="CLAIM">
						<div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 36, color: C.ink}}>PREFER_ON_DEVICE</div>
						<div style={{fontFamily: F.text, fontWeight: 600, fontSize: 46, lineHeight: 1.15, color: C.ink, marginTop: 18}}>“sounds private”</div>
					</Card>
					<div style={{fontSize: 56, color: C.ink3, opacity: useIn(ev - 4, 12)}}>→</div>
					<Card at={ev} k="EVIDENCE" tone={C.cloud}>
						<div style={{fontFamily: F.text, fontWeight: 600, fontSize: 38, lineHeight: 1.2, color: C.ink}}>Nano missing → it silently calls the cloud.</div>
						<div style={{fontFamily: F.mono, fontSize: 19, color: C.ink3, marginTop: 24, lineHeight: 1.5}}>
							callCloudOrDevice()
							<br />
							in @firebase/ai 3.1.0
						</div>
					</Card>
					<div style={{fontSize: 56, color: C.ink3, opacity: useIn(v - 4, 12)}}>→</div>
					<Card at={v} k="VERDICT" tone={C.blocked}>
						<div
							style={{
								display: 'inline-block',
								marginTop: 26,
								border: `5px solid ${C.blocked}`,
								borderRadius: 10,
								padding: '14px 22px',
								fontFamily: F.text,
								fontWeight: 700,
								fontSize: 50,
								lineHeight: 1.05,
								color: C.blocked,
								rotate: '-3deg',
								scale: String(stamp),
							}}
						>
							✕ RAW NOTE
							<br />
							LEAVES
						</div>
					</Card>
				</div>
			</AbsoluteFill>

			{/* d3 — the rule Airlock uses instead */}
			<AbsoluteFill style={{opacity: useIn(d3 - 4, 12)}}>
				<div style={{position: 'absolute', left: 140, top: 200, fontFamily: F.text, fontWeight: 700, fontSize: 60, color: C.ink}}>
					<Reveal at={d3}>Mode is chosen per step, by what the data is.</Reveal>
				</div>
				<div style={{position: 'absolute', left: 140, top: 360, display: 'flex', flexDirection: 'column', gap: 46}}>
					<Row at={W('d3', 'raw') - 4} data="Raw note" mode="ONLY_ON_DEVICE" tone={C.device} soft={C.deviceSoft} why="Detect identifiers · light tasks. Never falls back." />
					<Row at={W('d3', 'redacted') - 4} data="Redacted note" mode="PREFER_IN_CLOUD" tone={C.cloud} soft={C.cloudSoft} why="Referral, SOAP. Fallback is harmless: no identifiers." />
					<Row at={W('d3', 'badge') - 4} data="Every badge" mode="inferenceSource" tone={C.brand} soft={C.brandSoft} why="From the SDK response, never from intent." />
				</div>
				<div style={{position: 'absolute', left: 140, top: 820, fontFamily: F.mono, fontSize: 18, color: C.ink3, opacity: useIn(W('d3', 'badge'), 14)}}>
					src/firebase/ai.ts:49 detector · :64 local writer · :81 cloud writer · :106 inferenceSource
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
