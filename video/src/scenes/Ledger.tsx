import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {Backdrop, Code, FB, Hl, Kicker, R, Shot, Source} from '../ui';
import {C} from '../theme';
import {L, W} from '../timeline';

// 1:00–1:15 — the receipt for the request just made (same anonymous user), then the real Firestore rule.
const RULES = [
	'match /ledger/{eventId} {',
	'  allow read: if isOwner(uid);',
	'  allow create: if isOwner(uid)',
	'    && request.resource.data.keys().hasOnly([...])',
	"    && request.resource.data.inferenceSource == 'in_cloud'",
	'    && request.resource.data.identifiersSent == 0',
	'    && request.resource.data.payload is string',
	'    && request.resource.data.payload.size() <= 40000;',
	'  allow update, delete: if false; // append-only',
	'}',
];

export const Ledger: React.FC = () => {
	const f = useCurrentFrame();
	const rules = L('l2') - 4;
	const wash = interpolate(f, [rules, rules + 14], [0, 0.55], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill>
			<Backdrop />
			<Kicker n="02">THE EGRESS LEDGER</Kicker>
			<Source>LIVE APP · /ledger · FIRESTORE</Source>
			<Shot
				src="ledger"
				box={FB}
				keys={[
					[0, [150, 120, 1140, 620]],
					[W('l1', 'exact') - 6, [200, 160, 1040, 560]],
				]}
			>
				<Hl at={W('l1', 'really') - 4} until={W('l1', 'exact') - 6} rect={R('ledger', 'meta')} color={C.cloud} label="inferenceSource: in_cloud (FROM THE SDK)" />
				<Hl at={W('l1', 'exact') - 4} until={W('l1', 'identifiers') - 6} rect={R('ledger', 'pre')} label="THE EXACT REDACTED PAYLOAD" />
				<Hl at={W('l1', 'identifiers') - 4} until={rules + 4} rect={R('ledger', 'sentCard')} color={C.device} label="IDENTIFIERS SENT: 0" side="bottom" />
			</Shot>
			<AbsoluteFill style={{backgroundColor: C.paper, opacity: wash}} />
			<Code
				at={rules}
				title="firestore.rules · lines 24–33 (deployed, verified live)"
				lines={RULES}
				size={23}
				style={{left: 300, top: 220, width: 1320}}
				hot={[
					{line: 8, at: W('l2', 'append-only') - 4, until: W('l2', 'reject') - 6, color: C.brand},
					{line: 5, at: W('l2', 'reject') - 4, color: C.device},
				]}
			/>
		</AbsoluteFill>
	);
};
