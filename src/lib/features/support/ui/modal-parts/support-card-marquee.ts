export interface MarqueePoint {
	x: number;
	y: number;
}

export interface MarqueeSample extends MarqueePoint {
	angle: number;
}

export interface MarqueeLayout {
	repetitions: number;
	unit: number;
	charSpacing: number;
	effectiveGap: number;
	fontSize: number;
}

export interface MarqueeDrawContext {
	font: string;
	fillStyle: unknown;
	textAlign: string;
	textBaseline: string;
	setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
	clearRect(x: number, y: number, w: number, h: number): void;
	save(): void;
	restore(): void;
	translate(x: number, y: number): void;
	rotate(angle: number): void;
	fillText(text: string, x: number, y: number): void;
}

export interface MarqueeFrame {
	characters: readonly string[];
	samples: readonly MarqueePoint[];
	pathLength: number;
	layout: MarqueeLayout;
	offset: number;
	light: boolean;
	pixelRatio: number;
}

export const MARQUEE_WIDTH = 320;
export const MARQUEE_HEIGHT = 355;
export const MARQUEE_SPEED = 20;
export const MARQUEE_PATH_D =
	'M 40 8 H 280 Q 312 8 312 40 V 315 Q 312 347 280 347 H 40 Q 8 347 8 315 V 40 Q 8 8 40 8 Z';

const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const MIN_STEPS = 240;
const MIN_FONT_SIZE = 7;
const MAX_FONT_SIZE = 14;

export function marqueeStepCount(pathLength: number): number {
	return Math.max(MIN_STEPS, Math.round(pathLength / 1.2));
}

export function marqueeLayout(
	pathLength: number,
	repetitions: number,
	characterCount: number
): MarqueeLayout {
	const safeRepetitions = Math.max(1, repetitions);
	const unit = pathLength / safeRepetitions;
	const denominator = characterCount + 1;
	let charSpacing = (unit - 25) / denominator;
	if (!Number.isFinite(charSpacing) || charSpacing < 0.5) charSpacing = unit / denominator;
	const effectiveGap = Math.max(0, unit - denominator * charSpacing);
	const fontSize = Math.max(MIN_FONT_SIZE, Math.min(charSpacing * 1.5, MAX_FONT_SIZE));
	return { repetitions: safeRepetitions, unit, charSpacing, effectiveGap, fontSize };
}

export function marqueeFont(size: number): string {
	return `600 ${size.toFixed(2)}px ${MONO_FONT}`;
}

export function marqueeColors(light: boolean): { text: string; separator: string } {
	return {
		text: light ? 'rgba(15,23,42,0.55)' : 'rgba(255,255,255,0.68)',
		separator: light ? 'rgba(15,23,42,0.3)' : 'rgba(255,255,255,0.42)'
	};
}

export function sampleMarqueePoint(
	samples: readonly MarqueePoint[],
	pathLength: number,
	distance: number
): MarqueeSample {
	const steps = samples.length;
	let position = distance % pathLength;
	if (position < 0) position += pathLength;
	const index = (position / pathLength) * steps;
	const i0 = Math.floor(index);
	const i = ((i0 % steps) + steps) % steps;
	const t = index - i0;
	const a = samples[i];
	const b = samples[(i + 1) % steps];
	const prev = samples[(i - 1 + steps) % steps];
	const next = samples[(i + 1) % steps];
	return {
		x: a.x + (b.x - a.x) * t,
		y: a.y + (b.y - a.y) * t,
		angle: Math.atan2(next.y - prev.y, next.x - prev.x)
	};
}

export function advanceMarqueeOffset(
	offset: number,
	deltaSeconds: number,
	pathLength: number
): number {
	const delta = Math.min(deltaSeconds, 0.05);
	let next = (offset + MARQUEE_SPEED * delta) % pathLength;
	if (next < 0) next += pathLength;
	return next;
}

function drawCharacter(
	ctx: MarqueeDrawContext,
	samples: readonly MarqueePoint[],
	pathLength: number,
	character: string,
	distance: number,
	color: string,
	fontSize: number
): void {
	const point = sampleMarqueePoint(samples, pathLength, distance);
	ctx.save();
	ctx.translate(point.x, point.y);
	ctx.rotate(point.angle);
	ctx.font = marqueeFont(fontSize);
	ctx.fillStyle = color;
	ctx.fillText(character, 0, 0);
	ctx.restore();
}

export function drawMarqueeFrame(ctx: MarqueeDrawContext, frame: MarqueeFrame): void {
	const { characters, samples, pathLength, layout, offset, light, pixelRatio } = frame;
	ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
	ctx.clearRect(0, 0, MARQUEE_WIDTH, MARQUEE_HEIGHT);
	ctx.font = marqueeFont(layout.fontSize);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	const colors = marqueeColors(light);
	for (let r = 0; r < layout.repetitions; r++) {
		const base = offset - r * layout.unit;
		for (let j = 0; j < characters.length; j++) {
			drawCharacter(
				ctx,
				samples,
				pathLength,
				characters[j],
				base + j * layout.charSpacing,
				colors.text,
				layout.fontSize
			);
		}
		drawCharacter(
			ctx,
			samples,
			pathLength,
			'•',
			base + characters.length * layout.charSpacing + layout.effectiveGap / 2,
			colors.separator,
			layout.fontSize
		);
	}
}
