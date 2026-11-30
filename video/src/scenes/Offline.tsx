import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Backdrop, FB, Hl, Kicker, Note, R, Source, Stack, pad} from '../ui';
import {C} from '../theme';
import {L, W} from '../timeline';

// 1:15–1:30 — offline. The on-device run is NOT filmed (no Nano here): shown as the routing rule on /how,
// labelled. The offline-without-Nano block IS real footage (Wi-Fi off via Playwright setOffline).
export const Offline: React.FC = () => {
	const off = L('o2') - 6;
	return (
		<AbsoluteFill>
			<Backdrop />
			<Kicker n="03">OFFLINE</Kicker>
			<Source>{'LIVE APP · /how → / (OFFLINE)'}</Source>
			<Note at={W('o1', 'capable') - 6} style={{left: 460, top: 44}}>
				ON-DEVICE RUN NOT FILMED: NEEDS NANO-CAPABLE CHROME
			</Note>
			<Stack
				box={FB}
				items={[
					{
						src: 'how-table',
						from: 0,
						keys: [[0, pad(R('how-table', 'table'), 120, 60)]],
						hl: <Hl at={W('o1', 'light') - 4} rect={R('how-table', 'rowLight')} color={C.device} label="LIGHT TASK · RAW NOTE · ONLY_ON_DEVICE" side="bottom" />,
					},
					{
						src: 'offline',
						from: off,
						keys: [
							[off, [0, 0, 1440, 900]],
							[W('o2', 'refuses') - 6, [20, 0, 940, 700]],
						],
						hl: (
							<>
								<Hl at={W('o2', 'offline') - 2} until={W('o2', 'refuses') - 6} rect={R('offline', 'pill')} color={C.review} label="OFFLINE" side="bottom" />
								<Hl at={W('o2', 'refuses') - 4} until={W('o2', 'keeps') - 6} rect={R('offline', 'button')} color={C.blocked} label="BLOCKED · NO REQUEST MADE" side="bottom" />
								<Hl at={W('o2', 'keeps') - 4} until={W('o2', 'tells') - 6} rect={R('offline', 'note')} color={C.device} label="YOUR NOTE IS KEPT" />
								<Hl at={W('o2', 'tells') - 4} rect={pad(R('offline', 'reason'), 4)} label="THE ROUTER'S REASON" side="bottom" />
							</>
						),
					},
				]}
			/>
		</AbsoluteFill>
	);
};
