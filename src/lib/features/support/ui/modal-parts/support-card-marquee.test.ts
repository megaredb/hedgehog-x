import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	MARQUEE_HEIGHT,
	MARQUEE_WIDTH,
	advanceMarqueeOffset,
	drawMarqueeFrame,
	marqueeColors,
	marqueeFont,
	marqueeLayout,
	marqueeStepCount,
	sampleMarqueePoint,
	type MarqueeDrawContext
} from './support-card-marquee';

const SQUARE = [
	{ x: 0, y: 0 },
	{ x: 10, y: 0 },
	{ x: 10, y: 10 },
	{ x: 0, y: 10 }
];

describe('marqueeLayout', () => {
	it('spreads repetitions along the path and caps the font size', () => {
		const layout = marqueeLayout(1000, 2, 4);
		assert.equal(layout.repetitions, 2);
		assert.equal(layout.unit, 500);
		assert.equal(layout.charSpacing, 95);
		assert.equal(layout.effectiveGap, 25);
		assert.equal(layout.fontSize, 14);
	});

	it('keeps at least one repetition', () => {
		const layout = marqueeLayout(1000, 0, 4);
		assert.equal(layout.repetitions, 1);
		assert.equal(layout.unit, 1000);
		assert.equal(layout.charSpacing, 195);
	});

	it('falls back to even spacing and the minimum font for a tight path', () => {
		const layout = marqueeLayout(10, 1, 4);
		assert.equal(layout.charSpacing, 2);
		assert.equal(layout.effectiveGap, 0);
		assert.equal(layout.fontSize, 7);
	});
});

describe('marqueeStepCount', () => {
	it('keeps a minimum sampling density', () => {
		assert.equal(marqueeStepCount(120), 240);
		assert.equal(marqueeStepCount(1200), 1000);
	});
});

describe('sampleMarqueePoint', () => {
	it('wraps and interpolates a point along the sampled path', () => {
		const start = sampleMarqueePoint(SQUARE, 40, 0);
		assert.deepEqual({ x: start.x, y: start.y }, { x: 0, y: 0 });
		const middle = sampleMarqueePoint(SQUARE, 40, 15);
		assert.deepEqual({ x: middle.x, y: middle.y }, { x: 10, y: 5 });
		assert.ok(Math.abs(middle.angle - Math.PI / 4) < 1e-9);
		const wrapped = sampleMarqueePoint(SQUARE, 40, -10);
		assert.deepEqual({ x: wrapped.x, y: wrapped.y }, { x: 0, y: 10 });
	});
});

describe('advanceMarqueeOffset', () => {
	it('moves the offset at the fixed speed and clamps long frames', () => {
		assert.equal(advanceMarqueeOffset(0, 0.01, 100), 0.2);
		assert.equal(advanceMarqueeOffset(0, 0.2, 100), 1);
		assert.equal(advanceMarqueeOffset(99.9, 0.01, 100).toFixed(3), '0.100');
	});
});

describe('marquee colours and font', () => {
	it('uses dark ink for the light theme and white ink otherwise', () => {
		assert.notEqual(marqueeColors(true).text, marqueeColors(false).text);
		assert.notEqual(marqueeColors(true).separator, marqueeColors(false).separator);
		assert.match(marqueeFont(9.5), /^600 9\.50px ui-monospace/);
	});
});

function createRecorder() {
	const calls: string[] = [];
	const texts: Array<{ text: string; x: number; y: number; fillStyle: unknown }> = [];
	const translates: Array<{ x: number; y: number }> = [];
	const ctx: MarqueeDrawContext = {
		font: '',
		fillStyle: '',
		textAlign: '',
		textBaseline: '',
		setTransform: (...args: number[]) => calls.push(`setTransform:${args.join(',')}`),
		clearRect: (...args: number[]) => calls.push(`clearRect:${args.join(',')}`),
		save: () => calls.push('save'),
		restore: () => calls.push('restore'),
		translate: (x: number, y: number) => {
			calls.push(`translate:${x.toFixed(1)},${y.toFixed(1)}`);
			translates.push({ x, y });
		},
		rotate: (angle: number) => calls.push(`rotate:${angle.toFixed(3)}`),
		fillText: (text: string, x: number, y: number) => {
			texts.push({ text, x, y, fillStyle: ctx.fillStyle });
		}
	};
	return { ctx, calls, texts, translates };
}

describe('drawMarqueeFrame', () => {
	it('draws every character and the separator for each repetition', () => {
		const { ctx, calls, texts, translates } = createRecorder();
		const layout = marqueeLayout(40, 1, 4);
		drawMarqueeFrame(ctx, {
			characters: ['a', 'b', 'c', 'd'],
			samples: SQUARE,
			pathLength: 40,
			layout,
			offset: 0,
			light: false,
			pixelRatio: 2
		});
		assert.equal(texts.length, 5);
		assert.deepEqual(
			texts.map((item) => item.text),
			['a', 'b', 'c', 'd', '•']
		);
		assert.equal(texts[0].fillStyle, marqueeColors(false).text);
		assert.equal(texts[4].fillStyle, marqueeColors(false).separator);
		assert.deepEqual(translates[0], { x: 0, y: 0 });
		assert.ok(Math.abs(translates[4].x - 5.5) < 1e-9);
		assert.equal(translates[4].y, 10);
		assert.equal(calls[0], `setTransform:2,0,0,2,0,0`);
		assert.equal(calls[1], `clearRect:0,0,${MARQUEE_WIDTH},${MARQUEE_HEIGHT}`);
		assert.equal(calls.filter((call) => call === 'save').length, 5);
		assert.equal(calls.filter((call) => call === 'restore').length, 5);
		assert.equal(ctx.textAlign, 'center');
		assert.equal(ctx.textBaseline, 'middle');
		assert.equal(ctx.font, marqueeFont(layout.fontSize));
	});

	it('repeats the text once per repetition', () => {
		const { ctx, texts } = createRecorder();
		drawMarqueeFrame(ctx, {
			characters: ['a', 'b'],
			samples: SQUARE,
			pathLength: 40,
			layout: marqueeLayout(40, 2, 2),
			offset: 3,
			light: true,
			pixelRatio: 1
		});
		assert.equal(texts.length, 6);
		assert.deepEqual(
			texts.map((item) => item.text),
			['a', 'b', '•', 'a', 'b', '•']
		);
	});
});
