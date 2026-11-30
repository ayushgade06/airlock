import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {Backdrop, Reveal, useIn} from '../ui';
import {BRAND, C, F} from '../theme';
import {E, L, W} from '../timeline';

// End card: name, promise, where to try it, the sponsor tech in plain text. No logos but Airlock's own mark.
// Holds on the card (no fade to black) while the music resolves.
export const Close: React.FC = () => {
	const a = L('c1');
	const mark = useIn(a - 4, 20);
	const url = useIn(E('c1') + 8, 20);
	const glow = useIn(a, 60);
	return (
		<AbsoluteFill>
			<Backdrop night glow={`radial-gradient(ellipse 45% 40% at 50% 42%, rgba(127,211,196,${0.12 * glow}) 0%, rgba(0,0,0,0) 70%)`} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', paddingBottom: 120}}>
				<div style={{display: 'flex', alignItems: 'center', gap: 34}}>
					<Img src={staticFile('logo.svg')} style={{width: 132, height: 132, opacity: mark, scale: String(0.9 + 0.1 * mark)}} />
					<div style={{fontFamily: F.text, fontWeight: 700, fontSize: 150, lineHeight: 1, color: C.nightText, letterSpacing: '-0.02em'}}>
						<Reveal at={a}>{BRAND.name}</Reveal>
					</div>
				</div>
				<div style={{fontFamily: F.text, fontWeight: 600, fontSize: 60, lineHeight: 1.2, marginTop: 44, textAlign: 'center'}}>
					<Reveal at={W('c1', 'cloud-grade') - 3} style={{color: C.nightText}}>
						{BRAND.tagline[0]}
					</Reveal>
					<br />
					<Reveal at={W('c1', 'patient') - 3} style={{color: C.mint}}>
						{BRAND.tagline[1]}
					</Reveal>
				</div>
				<div style={{marginTop: 64, opacity: url, translate: `0 ${(1 - url) * 14}px`, textAlign: 'center'}}>
					<div style={{fontFamily: F.mono, fontWeight: 500, fontSize: 40, color: C.nightText}}>{BRAND.url}</div>
					<div style={{fontFamily: F.mono, fontSize: 24, letterSpacing: '0.18em', color: C.nightMuted, marginTop: 20}}>BUILT WITH FIREBASE AI LOGIC · HYBRID INFERENCE</div>
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
