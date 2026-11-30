import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {C, F} from './theme';

// Three YouTube thumbnail options (1280×720). Real UI crops only; no third-party logos.
//   npx remotion still Thumb1 out/thumb-1.png   (Thumb2, Thumb3 likewise)
const crop = (src: string, [x, y, w]: [number, number, number], width: number, height: number) => {
	const s = width / w;
	return (
		<div style={{width, height, overflow: 'hidden', position: 'relative', borderRadius: 14, boxShadow: '0 20px 60px rgba(0,0,0,0.35)'}}>
			<Img src={staticFile(`shots/${src}.png`)} style={{position: 'absolute', width: 1440 * s, height: 900 * s, left: -x * s, top: -y * s, maxWidth: 'none'}} />
		</div>
	);
};

const Mark: React.FC<{dark?: boolean}> = ({dark}) => (
	<div style={{position: 'absolute', left: 56, top: 48, display: 'flex', alignItems: 'center', gap: 14}}>
		<Img src={staticFile('logo.svg')} style={{width: 52, height: 52}} />
		<span style={{fontFamily: F.text, fontWeight: 700, fontSize: 40, color: dark ? C.nightText : C.ink}}>Airlock</span>
	</div>
);

/** A: the promise + the "0 identifiers" proof. */
export const Thumb1: React.FC = () => (
	<AbsoluteFill style={{background: C.night, padding: 56}}>
		<Mark dark />
		<div style={{position: 'absolute', left: 56, top: 170, width: 640, fontFamily: F.text, fontWeight: 700, fontSize: 82, lineHeight: 1.02, color: C.nightText, letterSpacing: '-0.02em'}}>
			Cloud AI.
			<br />
			<span style={{color: C.mint}}>0 patient identifiers</span> sent.
		</div>
		<div style={{position: 'absolute', right: 48, top: 120}}>{crop('ledger', [975, 165, 267], 470, 160)}</div>
		<div style={{position: 'absolute', right: 48, top: 310}}>{crop('ws7-cloudsaw', [940, 400, 470], 470, 330)}</div>
	</AbsoluteFill>
);

/** B: the decision — bouncer, not backup. */
export const Thumb2: React.FC = () => (
	<AbsoluteFill style={{background: C.paper}}>
		<Mark />
		<div style={{position: 'absolute', left: 56, top: 160, fontFamily: F.text, fontWeight: 700, fontSize: 92, lineHeight: 1.02, color: C.ink, letterSpacing: '-0.02em'}}>
			The on-device model
			<br />
			is the <span style={{color: C.device}}>bouncer</span>,
			<br />
			<span style={{color: C.ink3}}>not the backup.</span>
		</div>
		<div style={{position: 'absolute', left: 56, bottom: 56, display: 'flex', gap: 18, fontFamily: F.mono, fontWeight: 600, fontSize: 30}}>
			<span style={{color: C.device, background: C.deviceSoft, border: `2px solid ${C.device}`, borderRadius: 10, padding: '8px 16px'}}>ONLY_ON_DEVICE</span>
			<span style={{color: C.cloud, background: C.cloudSoft, border: `2px solid ${C.cloud}`, borderRadius: 10, padding: '8px 16px'}}>PREFER_IN_CLOUD</span>
		</div>
	</AbsoluteFill>
);

/** C: before/after — the real note vs what the cloud saw. */
export const Thumb3: React.FC = () => (
	<AbsoluteFill style={{background: C.paper}}>
		<Mark />
		<div style={{position: 'absolute', left: 56, top: 140, display: 'flex', gap: 28, alignItems: 'center'}}>
			<div>
				<div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 24, color: C.device, marginBottom: 10}}>ON YOUR LAPTOP</div>
				{crop('ws2-review', [44, 545, 480], 540, 300)}
			</div>
			<div style={{fontSize: 70, color: C.ink3}}>→</div>
			<div>
				<div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 24, color: C.cloud, marginBottom: 10}}>WHAT THE CLOUD SEES</div>
				{crop('ws7-cloudsaw', [952, 640, 228], 540, 300)}
			</div>
		</div>
		<div style={{position: 'absolute', left: 56, bottom: 44, fontFamily: F.text, fontWeight: 700, fontSize: 64, color: C.ink, letterSpacing: '-0.02em'}}>
			Patient identity stays on <span style={{color: C.brand}}>your machine.</span>
		</div>
	</AbsoluteFill>
);
