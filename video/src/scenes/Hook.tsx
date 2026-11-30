import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {Backdrop, FB, Hl, Kicker, R, Reveal, Shot, Source, pad, useIn, useOut} from '../ui';
import {C, F} from '../theme';
import {L, W} from '../timeline';

// 0:00–0:26 — WHO (independent clinicians) · PROBLEM (cloud needs the data; on-device too small) · HOW (hybrid split)
// over the real "How it works" airlock diagram. Judges may stop after 30 s, so all three land here.
const Card: React.FC<{at: number; tone: string; k: string; big: string}> = ({at, tone, k, big}) => {
	const p = useIn(at, 18);
	return (
		<div
			style={{
				width: 700,
				padding: '40px 46px 46px',
				borderRadius: 18,
				background: 'rgba(255,255,255,0.04)',
				border: `1.5px solid ${C.nightLine}`,
				borderTop: `6px solid ${tone}`,
				opacity: p,
				translate: `0 ${(1 - p) * 28}px`,
			}}
		>
			<div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 24, letterSpacing: '0.2em', color: tone}}>{k}</div>
			<div style={{fontFamily: F.text, fontWeight: 600, fontSize: 64, lineHeight: 1.08, color: C.nightText, marginTop: 22}}>{big}</div>
		</div>
	);
};

export const Hook: React.FC = () => {
	const f = useCurrentFrame();
	const b2 = L('h2');
	const b3 = L('h3');
	const out1 = useOut(b2 - 10, 12);
	const out2 = useOut(b3 - 14, 14);
	const night = interpolate(f, [b3 - 14, b3 + 4], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const shotIn = useIn(b3 - 2, 22);
	const in2 = useIn(b2 - 4, 10);
	const dev = W('h4', 'strips') - 6;
	const cloud = W('h4', 'cloud') - 4;
	const back = W('h4', 'restored') - 10;
	return (
		<AbsoluteFill>
			<Backdrop />
			<AbsoluteFill style={{opacity: night}}>
				<Backdrop night glow="radial-gradient(ellipse 50% 55% at 50% 40%, rgba(127,211,196,0.10) 0%, rgba(0,0,0,0) 70%)" />
			</AbsoluteFill>

			{/* beat 1 — who */}
			<AbsoluteFill style={{opacity: out1}}>
				<Kicker night n="FOR" at={6}>
					INDEPENDENT CLINICIANS
				</Kicker>
				<AbsoluteFill style={{justifyContent: 'center', paddingLeft: 160, paddingBottom: 80}}>
					<div style={{fontFamily: F.mono, fontSize: 30, color: C.nightMuted, letterSpacing: '0.04em'}}>
						<Reveal at={W('h1', 'independent') - 4}>GPs · physiotherapists · psychologists</Reveal>
					</div>
					<div style={{fontFamily: F.text, fontWeight: 700, fontSize: 132, lineHeight: 1.02, color: C.nightText, marginTop: 26, letterSpacing: '-0.02em'}}>
						<Reveal at={W('h1', 'referral') - 3}>Referral letters,</Reveal>
						<br />
						<Reveal at={W('h1', 'seconds') - 3} style={{color: C.mint}}>
							in seconds.
						</Reveal>
					</div>
				</AbsoluteFill>
			</AbsoluteFill>

			{/* beat 2 — the problem */}
			<AbsoluteFill style={{opacity: Math.min(out2, in2), justifyContent: 'center', alignItems: 'center', paddingBottom: 70}}>
				<div style={{display: 'flex', gap: 60, alignItems: 'stretch'}}>
					<Card at={W('h2', 'cloud') - 4} tone="#9B95FF" k="CLOUD AI" big="Needs the patient's data." />
					<Card at={W('h2', 'laptop') - 6} tone="#4CC282" k="ON-DEVICE AI" big="Too small for the job." />
				</div>
			</AbsoluteFill>

			{/* beat 3 — how: the real How-it-works page */}
			<AbsoluteFill style={{opacity: shotIn}}>
				<Kicker n="HOW" at={b3}>
					FIREBASE AI LOGIC · HYBRID INFERENCE
				</Kicker>
				<Source at={b3 + 6}>LIVE APP · /how</Source>
				<Shot
					src="how"
					box={FB}
					keys={[
						[b3, [150, 100, 1140, 700]],
						[W('h4', 'gemini') - 6, pad(R('how', 'airlock'), 30, 20)],
					]}
				>
					<Hl at={dev} until={cloud - 8} rect={R('how', 'detect')} color={C.device} label="ON THIS DEVICE · GEMINI NANO STRIPS IDENTIFIERS" />
					<Hl at={cloud} until={back - 8} rect={R('how', 'gemini')} color={C.cloud} label="CLOUD · WRITES FROM PLACEHOLDERS" />
					<Hl at={back} rect={R('how', 'vault')} color={C.device} label="REAL NAMES RESTORED LOCALLY" side="bottom" />
				</Shot>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
