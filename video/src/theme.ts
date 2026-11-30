import {Easing, staticFile} from 'remotion';
import {loadFont} from '@remotion/fonts';

// Airlock's own identity: tokens copied from airlock/src/styles.css (:root, light theme), IBM Plex (SIL OFL).
export const BRAND = {
	name: 'Airlock',
	url: 'airlock-clinic-7f3k.web.app',
	tagline: ['Cloud-grade AI.', 'Patient identity stays on your machine.'],
};

loadFont({family: 'Plex Sans', url: staticFile('fonts/PlexSans.ttf'), weight: '100 700'});
loadFont({family: 'Plex Mono', url: staticFile('fonts/PlexMono.ttf'), weight: '400'});
loadFont({family: 'Plex Mono', url: staticFile('fonts/PlexMono-Medium.ttf'), weight: '500'});
loadFont({family: 'Plex Mono', url: staticFile('fonts/PlexMono-SemiBold.ttf'), weight: '600'});

export const C = {
	paper: '#F7F5F0',
	surface: '#FFFDF9',
	sunken: '#EFECE4',
	ink: '#1C1F23',
	ink2: '#4A4F57',
	ink3: '#767B83',
	line: '#E2DDD2',
	line2: '#D3CDBF',
	brand: '#0F5257', // teal
	brandSoft: '#E3EEEC',
	device: '#1F8A4C', // green = on device
	deviceSoft: '#E4F2E9',
	cloud: '#4338CA', // indigo = cloud
	cloudSoft: '#E9E8FB',
	review: '#B45309', // amber = review
	reviewSoft: '#FBEFDF',
	blocked: '#B91C1C', // red = blocked
	blockedSoft: '#FBE6E4',
	// the one dark surface (hook problem beat + end card): deepened brand teal
	night: '#0B2C2F',
	nightLine: '#1E4a4e',
	nightText: '#EEF3F1',
	nightMuted: '#9DB7B4',
	mint: '#7FD3C4', // brand accent on dark
};

export const F = {
	text: '"Plex Sans", "Segoe UI", sans-serif',
	mono: '"Plex Mono", Consolas, monospace',
};

export const ease = Easing.bezier(0.16, 1, 0.3, 1); // entrances
export const glide = Easing.bezier(0.65, 0, 0.35, 1); // camera moves
