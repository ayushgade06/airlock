import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Backdrop, FB, Hl, Kicker, Note, R, Source, Stack, pad} from '../ui';
import {C} from '../theme';
import {L, W} from '../timeline';

// 0:25–1:01 — the one scenario: the built-in synthetic "Knee: ortho referral", live app, Lite shield (honest: no Nano here).
// Settled stills of each real state, crossfaded on the narration; one highlight at a time.
export const Workspace: React.FC = () => {
	const lite = W('w1', 'this') - 4;
	const sel = L('w2') - 4;
	const red = W('w2', 'becomes') - 8;
	const out = L('w3') - 4;
	const cloud = L('w4') - 6;
	const fin = L('w5') - 6;
	const saw = W('w5', 'open') - 8;
	const left: [number, number, number, number] = [20, 440, 900, 330];
	return (
		<AbsoluteFill>
			<Backdrop />
			<Kicker n="01">THE WORKSPACE</Kicker>
			<Source>LIVE APP · airlock-clinic-7f3k.web.app</Source>
			<Note at={lite + 6} style={{left: 560, top: 44}}>
				THIS LAPTOP: GEMINI NANO “UNAVAILABLE” → LITE SHIELD
			</Note>
			<Stack
				box={FB}
				items={[
					{
						src: 'ws1-highlights',
						from: 0,
						keys: [
							[0, [0, 0, 1440, 900]],
							[W('w1', 'synthetic') - 4, [20, 120, 900, 780]],
						],
						hl: <Hl at={W('w1', 'synthetic') - 2} rect={R('ws1-highlights', 'note')} label="SYNTHETIC NOTE · IDENTIFIERS HIGHLIGHTED LOCALLY" />,
					},
					{
						src: 'ws2-review',
						from: lite,
						keys: [
							[lite, [0, 0, 1440, 900]],
							[W('w1', 'lite') - 4, [440, 0, 1000, 560]],
						],
						hl: (
							<>
								<Hl at={W('w1', 'lite') - 2} until={W('w1', 'on-device') - 6} rect={R('ws2-review', 'lite')} color={C.review} label="LITE SHIELD" side="bottom" />
								<Hl at={W('w1', 'on-device') - 4} until={W('w1', 'required') - 6} rect={[616, 231, 141, 24]} color={C.device} label="PATTERNS, ON DEVICE" side="bottom" />
								<Hl at={W('w1', 'required') - 4} rect={R('ws2-review', 'reviewRow')} color={C.review} label="HUMAN REVIEW REQUIRED" side="bottom" />
							</>
						),
					},
					{
						src: 'ws3-select',
						from: sel,
						keys: [[sel, left]],
						hl: (
							<>
								<Hl at={W('w2', 'koth-rood') - 6} until={W('w2', 'swiftbite') - 8} rect={R('ws3-select', 'kothrud')} color={C.review} label="MISSED BY PATTERNS: PLACE" side="bottom" />
								<Hl at={W('w2', 'swiftbite') - 6} until={W('w2', 'redact') - 6} rect={R('ws3-select', 'swiftbite')} color={C.review} label="MISSED: EMPLOYER (ORG)" side="bottom" />
								<Hl at={W('w2', 'redact') - 4} until={red - 2} rect={R('ws3-select', 'redactBtn')} label="SELECT → REDACT SELECTION" />
							</>
						),
					},
					{
						src: 'ws3b-redacted',
						from: red,
						keys: [[red, left]],
						hl: <Hl at={red + 6} rect={[90, 604, 98, 41]} color={C.device} label="REDACTED BY HAND · NOW PLACEHOLDERS" side="bottom" />,
					},
					{
						src: 'ws4-outbound',
						from: out,
						keys: [
							[out, [300, 120, 1000, 760]],
							[W('w3', 'what') - 4, pad(R('ws4-outbound', 'outbound'), 160, 30)],
						],
						hl: (
							<>
								<Hl at={W('w3', 'placeholders') - 4} until={W('w3', 'zero') - 6} rect={R('ws4-outbound', 'pre')} label="THE EXACT TEXT THAT WILL LEAVE" side="bottom" />
								<Hl at={W('w3', 'zero') - 4} rect={R('ws4-outbound', 'pill')} color={C.device} label="0 IDENTIFIERS" side="bottom" />
							</>
						),
					},
					{
						src: 'ws5-cloud',
						from: cloud,
						keys: [[cloud, pad(R('ws5-cloud', 'stages'), 220, 20)]],
						hl: <Hl at={cloud + 10} rect={R('ws5-cloud', 'generateRow')} color={C.cloud} label="CLOUD GEMINI · REDACTED TEXT ONLY" side="bottom" />,
					},
					{
						src: 'ws6-final',
						from: fin,
						keys: [[fin, [760, 150, 680, 560]]],
						hl: <Hl at={W('w5', 'underlined') - 6} until={saw - 4} rect={pad(R('ws6-final', 'restored'), 4)} color={C.device} label="RESTORED ON THIS DEVICE" side="bottom" />,
					},
					{
						src: 'ws7-cloudsaw',
						from: saw,
						keys: [[saw, pad(R('ws7-cloudsaw', 'panel'), 120, 10)]],
						hl: <Hl at={W('w5', 'actually') - 6} rect={pad(R('ws7-cloudsaw', 'person1'), 3)} color={C.cloud} label="WHAT GEMINI RECEIVED: [PERSON_1]" side="bottom" />,
					},
				]}
			/>
		</AbsoluteFill>
	);
};
