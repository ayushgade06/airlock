import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Backdrop, Code, FB, Hl, Kicker, Note, R, Shot, Source, pad, useIn, useOut} from '../ui';
import {C, F} from '../theme';
import {L, W} from '../timeline';

// 1:51–2:26 — measured, not claimed. Every card is a real excerpt: test source, captured terminal output
// (capture/tests-*.txt), the App Check replay (capture/appcheck.txt), remoteconfig.template.json, the live Eval lab.
const GUARD = [
	"{ placeholder: '[PHONE_1]', original: '+91 98201 44321' }  // vault",
	'',
	"['exact',              'Patient Rahul Deshpande'],",
	"['re-cased',           'patient RAHUL deshpande'],",
	"['alias',              'Rahul is better'],",
	"['digits reformatted', 'call 98201-44321'],",
	"['digits compact',     'call 9820144321'],",
	"])('catches %s leak', (_name, payload) => {",
	'  expect(() => assertNoLeak(payload, vault)).toThrow(EgressViolation);',
];
const UNIT = ['$ npm test', '', ' Test Files  6 passed (6)', '      Tests  130 passed (130)'];
const E2E = ['$ BASE_URL=https://airlock-clinic-7f3k.web.app \\', '  npx playwright test airlock.spec.ts', '', '  ✓ Lite shield referral: … nothing identifying on the wire', '  ✓ offline without an on-device model: blocked …', '  10 passed (53.1s)'];
const APPCHECK = [
	'POST firebasevertexai.googleapis.com/…/gemini-3.5-flash-lite:generateContent',
	'(the app’s real request, X-Firebase-AppCheck header removed)',
	'',
	'HTTP 401',
	'"message": "Firebase App Check token is invalid."',
];
const RC = ['"cloud_model_name": {', '  "defaultValue": { "value": "gemini-3.5-flash-lite" },', '  "description": "Cloud model used by AI Logic for redacted text"', '}'];

const Seg: React.FC<{a: number; b: number; children: React.ReactNode}> = ({a, b, children}) => {
	const o = Math.min(useIn(a, 12), useOut(b, 12));
	return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

export const Proof: React.FC = () => {
	const t2 = L('p2') - 4;
	const t3 = L('p3') - 4;
	const rc = W('p3', 'remote') - 6;
	const t5 = L('p5') - 4;
	return (
		<AbsoluteFill>
			<Backdrop />
			<Kicker n="05">MEASURED, NOT CLAIMED</Kicker>

			<Seg a={0} b={t2 - 10}>
				<Source>src/core/privacy.test.ts · egress guard</Source>
				<Code
					at={L('p1')}
					title="src/core/privacy.test.ts (excerpt) · runs before every cloud call and Firestore write"
					lines={GUARD}
					size={24}
					style={{left: 200, top: 200, width: 1520}}
					hot={[
						{line: 0, at: W('p1', 'phone') - 6, until: W('p1', 're-formatted') - 6, color: C.review},
						{line: 5, at: W('p1', 're-formatted') - 4, color: C.blocked},
					]}
				/>
				<div style={{position: 'absolute', left: 200, top: 720, fontFamily: F.text, fontWeight: 700, fontSize: 44, color: C.blocked, opacity: useIn(W('p1', 'blocked') - 4, 12)}}>
					98201-44321 → EgressViolation: request blocked
				</div>
			</Seg>

			<Seg a={t2} b={t3 - 10}>
				<Source>CAPTURED 2026-11-25 · capture/tests-*.txt</Source>
				<Code dark at={t2} title="unit + integration (Vitest)" lines={UNIT} size={28} style={{left: 200, top: 210, width: 640}} hot={[{line: 3, at: W('p2', 'thirty') - 4, color: '#4CC282'}]} />
				<Code dark at={W('p2', 'ten') - 6} title="end-to-end (Playwright, real Firebase, live app)" lines={E2E} size={22} style={{left: 880, top: 210, width: 840}} hot={[{line: 5, at: W('p2', 'pass') - 4, color: '#4CC282'}]} />
			</Seg>

			<Seg a={t3} b={t5 - 10}>
				<Source>capture/appcheck.txt · remoteconfig.template.json</Source>
				<Code dark at={t3} title="App Check: ENFORCED for AI Logic + Firestore · replayed 2026-11-25" lines={APPCHECK} size={25} style={{left: 200, top: 190, width: 1520}} hot={[{line: 3, at: W('p3', 'four-oh-one') - 4, color: '#F07B72'}]} />
				<Code at={rc} title="Remote Config · remoteconfig.template.json" lines={RC} size={25} style={{left: 200, top: 560, width: 1520}} hot={[{line: 1, at: W('p3', 'model') - 4, color: C.brand}]} />
			</Seg>

			<Seg a={t5} b={1e9}>
				<Source>LIVE APP · /lab · 25 SYNTHETIC NOTES, 135 LABELLED IDENTIFIERS</Source>
				<Note at={W('p5', 'recall') - 2} style={{left: 640, top: 44}}>
					58.5% (TABLE ROUNDS TO 59%)
				</Note>
				<Shot
					src="lab"
					box={FB}
					keys={[
						[t5, [180, 150, 1080, 620]],
						[W('p5', 'patterns') - 6, pad(R('lab', 'table'), 60, 20)],
					]}
				>
					<Hl at={W('p5', 'recall') - 4} until={W('p5', 'precision') - 6} rect={R('lab', 'recall')} label="RECALL · ALL IDENTIFIERS" />
					<Hl at={W('p5', 'precision') - 4} until={W('p5', 'seventeen') - 8} rect={R('lab', 'precision')} color={C.device} label="PRECISION 100%" side="bottom" />
					<Hl at={W('p5', 'seventeen') - 6} until={W('p5', 'closing') - 6} rect={R('lab', 'people')} color={C.review} label="PEOPLE: 17 / 44" side="bottom" />
					<Hl at={W('p5', 'closing') - 4} rect={[895, 237, 336, 427]} color={C.device} label="GEMINI NANO + PATTERNS: RUN ON A NANO-CAPABLE MACHINE" align="right" />
				</Shot>
			</Seg>
		</AbsoluteFill>
	);
};
