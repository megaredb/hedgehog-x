<script lang="ts">
	import {
		MARQUEE_HEIGHT,
		MARQUEE_PATH_D,
		MARQUEE_WIDTH,
		advanceMarqueeOffset,
		drawMarqueeFrame,
		marqueeLayout,
		marqueeStepCount
	} from './support-card-marquee';

	let {
		text,
		repetitions = 2,
		light = false,
		active = true
	}: { text: string; repetitions?: number; light?: boolean; active?: boolean } = $props();

	let canvas: HTMLCanvasElement | null = $state(null);

	function startMarquee(element: HTMLCanvasElement): (() => void) | void {
		const context = element.getContext('2d');
		if (!context) return;
		const ctx = context;

		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		element.width = Math.round(MARQUEE_WIDTH * dpr);
		element.height = Math.round(MARQUEE_HEIGHT * dpr);

		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.style.cssText =
			'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden;';
		const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		path.setAttribute('d', MARQUEE_PATH_D);
		svg.appendChild(path);
		document.body.appendChild(svg);

		let pathLength = 0;
		try {
			pathLength = path.getTotalLength();
		} catch {
			pathLength = 0;
		}
		if (!pathLength) {
			svg.remove();
			return;
		}

		const samples: { x: number; y: number }[] = [];
		const steps = marqueeStepCount(pathLength);
		for (let i = 0; i < steps; i++) {
			const point = path.getPointAtLength((pathLength * i) / steps);
			samples.push({ x: point.x, y: point.y });
		}

		const characters = Array.from(text);
		const layout = marqueeLayout(pathLength, repetitions, characters.length);

		let offset = 0;
		let lastTime = 0;
		let frameId = 0;

		function renderFrame(currentOffset: number) {
			drawMarqueeFrame(ctx, {
				characters,
				samples,
				pathLength,
				layout,
				offset: currentOffset,
				light,
				pixelRatio: dpr
			});
		}

		const isReducedMotion = () =>
			document.documentElement.dataset.reduceMotion === 'true' ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (isReducedMotion()) {
			renderFrame(0);
			return () => {
				svg.remove();
			};
		}

		function frame(time: number) {
			if (!lastTime) lastTime = time;
			const delta = (time - lastTime) / 1000;
			lastTime = time;
			offset = advanceMarqueeOffset(offset, delta, pathLength);
			renderFrame(offset);
			frameId = requestAnimationFrame(frame);
		}

		frameId = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(frameId);
			svg.remove();
		};
	}

	$effect(() => {
		if (!active || !canvas) return;
		return startMarquee(canvas);
	});
</script>

<canvas bind:this={canvas} class="support-card-marquee-canvas" aria-hidden="true"></canvas>

<style>
	.support-card-marquee-canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		z-index: 3;
	}
</style>
