import React from 'react';
import {Composition, Still} from 'remotion';
import {Film} from './Film';
import {Thumb1, Thumb2, Thumb3} from './Thumb';
import {TL} from './timeline';
import './theme';

export const Root: React.FC = () => (
	<>
		<Composition id="Film" component={Film} durationInFrames={TL.total} fps={TL.fps} width={1920} height={1080} defaultProps={{captions: true}} />
		<Still id="Thumb1" component={Thumb1} width={1280} height={720} />
		<Still id="Thumb2" component={Thumb2} width={1280} height={720} />
		<Still id="Thumb3" component={Thumb3} width={1280} height={720} />
	</>
);
