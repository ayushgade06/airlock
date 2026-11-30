import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame} from 'remotion';
import {C, F, ease, glide} from './theme';
import captured from '../capture/rects.json';
import extra from './rects.extra.json';

export type Rect = [number, number, number, number];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Source screenshots are the live app at 1440×900 CSS px (captured @2x). All coordinates are CSS px.
export const SW = 1440;
export const SH = 900;

/** Rect measured from the live DOM at capture time (capture/rects.json) or from the PNG (rects.extra.json). */
export const R = (shot: string, key: string): Rect => {
	const r = (extra as Record<string, Record<string, number[]>>)[shot]?.[key] ?? (captured as Record<string, Record<string, number[] | null>>)[shot]?.[key];
	if (!r) throw new Error(`no rect ${shot}.${key}`);
	return r as Rect;
};
/** Grow a rect by `p` px on every side. */
export const pad = (r: Rect, p: number, py = p): Rect => [r[0] - p, r[1] - py, r[2] + 2 * p, r[3] + 2 * py];

export const useIn = (at: number, dur = 18, easing = ease) => {
	const f = useCurrentFrame();
	return interpolate(f, [at, at + dur], [0, 1], {...clamp, easing});
};
export const useOut = (at: number, dur = 14) => {
	const f = useCurrentFrame();
	return interpolate(f, [at, at + dur], [1, 0], {...clamp, easing: glide});
};
/** 0→1→0 window: visible from `a` to `b`. */
export const useWin = (a: number, b: number, d = 14) => {
	const f = useCurrentFrame();
	return interpolate(f, [a, a + d, b, b + d], [0, 1, 1, 0], {...clamp, easing: ease});
};

/** Warm paper (the app's own background) or the one dark teal surface, with faint grain. */
export const Backdrop: React.FC<{night?: boolean; glow?: string}> = ({night, glow}) => {
	const f = useCurrentFrame();
	const gx = Math.floor(random(`gx${Math.floor(f / 2)}`) * 512);
	const gy = Math.floor(random(`gy${Math.floor(f / 2)}`) * 512);
	return (
		<AbsoluteFill style={{backgroundColor: night ? C.night : C.paper}}>
			{glow ? <AbsoluteFill style={{background: glow}} /> : null}
			<AbsoluteFill
				style={{
					backgroundImage: `url(${staticFile('noise.png')})`,
					backgroundPosition: `${gx}px ${gy}px`,
					opacity: night ? 0.05 : 0.06,
					mixBlendMode: night ? 'screen' : 'multiply',
				}}
			/>
			<AbsoluteFill
				style={{
					background: night
						? 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.4) 100%)'
						: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(70,60,40,0.10) 100%)',
				}}
			/>
		</AbsoluteFill>
	);
};

export const Reveal: React.FC<{at: number; dur?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({at, dur = 20, children, style}) => {
	const p = useIn(at, dur);
	return (
		<span style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.06em', ...style}}>
			<span style={{display: 'inline-block', translate: `0 ${(1 - p) * 105}%`, opacity: interpolate(p, [0, 0.3], [0, 1], clamp)}}>{children}</span>
		</span>
	);
};

export const Rise: React.FC<{at: number; dur?: number; y?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({at, dur = 18, y = 24, children, style}) => {
	const p = useIn(at, dur);
	return <div style={{opacity: p, translate: `0 ${(1 - p) * y}px`, ...style}}>{children}</div>;
};

/** Chapter label, e.g. "02 — THE AIRLOCK". */
export const Kicker: React.FC<{n?: string; children: React.ReactNode; at?: number; night?: boolean; style?: React.CSSProperties}> = ({n, children, at = 4, night, style}) => {
	const p = useIn(at, 16);
	return (
		<div
			style={{
				position: 'absolute',
				left: 120,
				top: 52,
				fontFamily: F.mono,
				fontWeight: 500,
				fontSize: 21,
				letterSpacing: '0.2em',
				color: night ? C.nightMuted : C.ink3,
				opacity: p,
				translate: `${(1 - p) * -16}px 0`,
				display: 'flex',
				gap: 16,
				alignItems: 'center',
				...style,
			}}
		>
			{n ? <span style={{color: night ? C.mint : C.brand, fontWeight: 600}}>{n}</span> : null}
			<span style={{width: 34, height: 2, background: night ? C.nightLine : C.line2}} />
			<span>{children}</span>
		</div>
	);
};

/** Where the footage comes from (top right). */
export const Source: React.FC<{children: React.ReactNode; at?: number; night?: boolean; style?: React.CSSProperties}> = ({children, at = 10, night, style}) => {
	const p = useIn(at, 16);
	return (
		<div style={{position: 'absolute', right: 120, top: 56, fontFamily: F.mono, fontSize: 17, letterSpacing: '0.08em', color: night ? C.nightMuted : C.ink3, opacity: p, ...style}}>
			{children}
		</div>
	);
};

type Key = [number, Rect];
/** Expand a region of interest to the box's aspect ratio, kept inside the source. */
const fit = (r: Rect, aspect: number): Rect => {
	let [x, y, w, h] = r;
	if (w / h < aspect) {
		const nw = h * aspect;
		x -= (nw - w) / 2;
		w = nw;
	} else {
		const nh = w / aspect;
		y -= (nh - h) / 2;
		h = nh;
	}
	if (w > SW) [w, h] = [SW, SW / aspect];
	if (h > SH) [w, h] = [SH * aspect, SH];
	x = Math.min(Math.max(0, x), SW - w);
	y = Math.min(Math.max(0, y), SH - h);
	return [x, y, w, h];
};
const camAt = (f: number, keys: Key[], aspect: number): Rect => {
	const k = keys.map(([t, r]) => [t, fit(r, aspect)] as Key);
	if (f <= k[0][0]) return k[0][1];
	for (let i = 0; i < k.length - 1; i++) {
		const [fa, ra] = k[i];
		const [fb, rb] = k[i + 1];
		if (f <= fb) {
			const t = interpolate(f, [fa, fb], [0, 1], {...clamp, easing: glide});
			return ra.map((v, j) => v + (rb[j] - v) * t) as Rect;
		}
	}
	return k[k.length - 1][1];
};

/**
 * Virtual camera over a real 1440×900 screenshot. `keys` = [frame, region of interest]; the region is
 * widened to the box's aspect. Children are overlays in the screenshot's CSS-px coordinates.
 */
export const Shot: React.FC<{src: string; keys: Key[]; box: Rect; radius?: number; children?: React.ReactNode; style?: React.CSSProperties}> = ({
	src,
	keys,
	box,
	radius = 14,
	children,
	style,
}) => {
	const f = useCurrentFrame();
	const [bx, by, bw, bh] = box;
	const [x, y, w, h] = camAt(f, keys, bw / bh);
	const s = Math.max(bw / w, bh / h);
	return (
		<div
			style={{
				position: 'absolute',
				left: bx,
				top: by,
				width: bw,
				height: bh,
				overflow: 'hidden',
				borderRadius: radius,
				boxShadow: `0 0 0 1px ${C.line2}, 0 30px 80px -20px rgba(40,35,25,0.28)`,
				backgroundColor: C.paper,
				...style,
			}}
		>
			<div style={{position: 'absolute', width: SW, height: SH, transformOrigin: '0 0', translate: `${bw / 2 - (x + w / 2) * s}px ${bh / 2 - (y + h / 2) * s}px`, scale: String(s)}}>
				<Img src={staticFile(`shots/${src}.png`)} style={{width: SW, height: SH, display: 'block'}} />
				{children}
			</div>
		</div>
	);
};

/** One highlight at a time: dims the rest of the screenshot and frames the thing being said. */
export const Hl: React.FC<{at: number; until?: number; rect: Rect; dim?: number; color?: string; label?: string; side?: 'top' | 'bottom'; size?: number; align?: 'left' | 'right'}> = ({
	at,
	until = 1e9,
	rect,
	dim = 0.42,
	color = C.brand,
	label,
	side = 'top',
	size = 13,
	align = 'left',
}) => {
	const f = useCurrentFrame();
	const p = interpolate(f, [at, at + 12, until, until + 10], [0, 1, 1, 0], {...clamp, easing: ease});
	if (p <= 0) return null;
	const [x, y, w, h] = rect;
	const grow = (1 - p) * 8;
	return (
		<div
			style={{
				position: 'absolute',
				left: x - 5 - grow,
				top: y - 5 - grow,
				width: w + 10 + grow * 2,
				height: h + 10 + grow * 2,
				borderRadius: 7,
				border: `2.5px solid ${color}`,
				opacity: p,
				boxShadow: `0 0 0 3000px rgba(28,31,35,${dim * p})`,
			}}
		>
			{label ? (
				<div
					style={{
						position: 'absolute',
						[align]: -2.5,
						[side === 'top' ? 'bottom' : 'top']: 'calc(100% + 6px)',
						background: color,
						color: '#fff',
						fontFamily: F.mono,
						fontWeight: 600,
						fontSize: size,
						letterSpacing: '0.1em',
						padding: '3px 7px',
						borderRadius: 4,
						whiteSpace: 'nowrap',
					}}
				>
					{label}
				</div>
			) : null}
		</div>
	);
};

/** Stack of screenshots that crossfade in at their `from` frame (settled stills, no follow-cam). */
export const Stack: React.FC<{box: Rect; items: {src: string; from: number; keys: Key[]; hl?: React.ReactNode}[]}> = ({box, items}) => {
	const f = useCurrentFrame();
	return (
		<>
			{items.map((it, i) => {
				const next = items[i + 1]?.from ?? 1e9;
				const o = i === 0 ? 1 : interpolate(f, [it.from, it.from + 12], [0, 1], clamp);
				if (f >= next + 12 || o <= 0) return null;
				return (
					<Shot key={it.src + i} src={it.src} box={box} keys={it.keys} style={{opacity: o}}>
						{it.hl}
					</Shot>
				);
			})}
		</>
	);
};

/** Honesty tag: what this footage is (and is not). */
export const Note: React.FC<{children: React.ReactNode; at?: number; color?: string; style?: React.CSSProperties}> = ({children, at = 6, color = C.review, style}) => {
	const p = useIn(at, 14);
	return (
		<div
			style={{
				position: 'absolute',
				fontFamily: F.mono,
				fontWeight: 500,
				fontSize: 18,
				letterSpacing: '0.06em',
				color,
				background: C.surface,
				border: `1.5px solid ${color}`,
				padding: '7px 13px',
				borderRadius: 999,
				opacity: p,
				display: 'flex',
				alignItems: 'center',
				gap: 10,
				...style,
			}}
		>
			<span style={{width: 9, height: 9, borderRadius: 5, background: color}} />
			{children}
		</div>
	);
};

/** A real excerpt of a file or terminal output, typeset (not a screenshot). */
export const Code: React.FC<{
	title: string;
	lines: string[];
	at: number;
	hot?: {line: number; at: number; until?: number; color?: string}[];
	style?: React.CSSProperties;
	size?: number;
	dark?: boolean;
}> = ({title, lines, at, hot = [], style, size = 21, dark}) => {
	const f = useCurrentFrame();
	const p = useIn(at, 18);
	return (
		<div
			style={{
				position: 'absolute',
				background: dark ? '#14181B' : C.surface,
				border: `1px solid ${dark ? '#2B2F34' : C.line2}`,
				borderRadius: 14,
				boxShadow: '0 30px 80px -24px rgba(40,35,25,0.3)',
				overflow: 'hidden',
				opacity: p,
				translate: `0 ${(1 - p) * 26}px`,
				...style,
			}}
		>
			<div
				style={{
					fontFamily: F.mono,
					fontSize: 16,
					letterSpacing: '0.06em',
					color: dark ? '#8A8E94' : C.ink3,
					padding: '12px 20px',
					borderBottom: `1px solid ${dark ? '#2B2F34' : C.line}`,
					background: dark ? '#0E1012' : C.sunken,
				}}
			>
				{title}
			</div>
			<div style={{padding: '14px 0'}}>
				{lines.map((l, i) => {
					const h = hot.find((x) => x.line === i);
					const hp = h ? interpolate(f, [h.at, h.at + 10, h.until ?? 1e9, (h.until ?? 1e9) + 10], [0, 1, 1, 0], {...clamp}) : 0;
					const col = h?.color ?? C.brand;
					return (
						<div
							key={i}
							style={{
								fontFamily: F.mono,
								fontSize: size,
								lineHeight: 1.55,
								whiteSpace: 'pre',
								color: dark ? '#E6E4DE' : C.ink,
								padding: '0 20px',
								background: hp ? `${col}${Math.round(hp * 0x22).toString(16).padStart(2, '0')}` : undefined,
								boxShadow: hp ? `inset ${Math.round(4 * hp)}px 0 0 ${col}` : undefined,
							}}
						>
							{l || ' '}
						</div>
					);
				})}
			</div>
		</div>
	);
};

/** Standard footage box: ends above the caption band (captions sit at y≈944). */
export const FB: Rect = [200, 124, 1520, 780];
