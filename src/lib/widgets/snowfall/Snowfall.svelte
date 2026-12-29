<script lang="ts">
	import { onMount } from 'svelte';
	import { getStoredSnowfall, SNOWFALL_CHANGED_EVENT } from '$lib/shared/settings';

	let { masterEnabled = false }: { masterEnabled?: boolean } = $props();

	let stored = $state<boolean | null>(null);
	let mounted = $state(false);
	let canvas = $state<HTMLCanvasElement | null>(null);

	onMount(() => {
		stored = getStoredSnowfall();
		mounted = true;
		const refresh = () => {
			stored = getStoredSnowfall();
		};
		const onChange = (event: Event) => {
			const detail = (event as CustomEvent<{ enabled?: boolean }>).detail;
			stored = typeof detail?.enabled === 'boolean' ? detail.enabled : getStoredSnowfall();
		};
		window.addEventListener(SNOWFALL_CHANGED_EVENT, onChange);
		window.addEventListener('hedgehog:user-data-synced', refresh);
		window.addEventListener('storage', refresh);
		return () => {
			window.removeEventListener(SNOWFALL_CHANGED_EVENT, onChange);
			window.removeEventListener('hedgehog:user-data-synced', refresh);
			window.removeEventListener('storage', refresh);
		};
	});

	const active = $derived(mounted && Boolean(masterEnabled) && (stored ?? true));

	$effect(() => {
		if (!active || !canvas) return;
		return startSnowfall(canvas);
	});

	function startSnowfall(target: HTMLCanvasElement): () => void {
		const context = target.getContext('2d');
		if (!context) return () => {};
		let width = window.innerWidth;
		let height = window.innerHeight;
		let raf = 0;
		let last = performance.now();
		const dpr = Math.min(window.devicePixelRatio || 1, 2);

		interface Flake {
			x: number;
			y: number;
			size: number;
			speed: number;
			sway: number;
			phase: number;
			spin: number;
			alpha: number;
			flaky: boolean;
		}
		const random = (min: number, max: number) => min + Math.random() * (max - min);
		const flakeCount = Math.max(24, Math.min(110, Math.round((width * height) / 17000)));
		let flakes: Flake[] = [];

		const makeFlake = (atTop: boolean): Flake => ({
			x: random(0, width),
			y: atTop ? random(-height * 0.2, -10) : random(0, height),
			size: random(1.1, 3.8),
			speed: random(16, 72),
			sway: random(6, 24),
			phase: random(0, Math.PI * 2),
			spin: random(-1.5, 1.5),
			alpha: random(0.35, 0.95),
			flaky: Math.random() < 0.28
		});

		const rebuildFlakes = () => {
			flakes = Array.from({ length: flakeCount }, () => makeFlake(false));
		};
		const resize = () => {
			width = window.innerWidth;
			height = window.innerHeight;
			target.width = Math.max(1, Math.floor(width * dpr));
			target.height = Math.max(1, Math.floor(height * dpr));
			context.setTransform(dpr, 0, 0, dpr, 0, 0);
			if (flakes.length === 0) rebuildFlakes();
		};
		resize();
		rebuildFlakes();
		window.addEventListener('resize', resize);

		const drawSnowflake = (flake: Flake, color: string) => {
			context.save();
			context.translate(flake.x, flake.y);
			context.rotate(flake.phase + performance.now() * 0.00015 * flake.spin);
			context.strokeStyle = color;
			context.lineWidth = Math.max(0.7, flake.size * 0.28);
			context.lineCap = 'round';
			for (let arm = 0; arm < 3; arm += 1) {
				context.rotate(Math.PI / 3);
				context.beginPath();
				context.moveTo(-flake.size, 0);
				context.lineTo(flake.size, 0);
				context.stroke();
			}
			context.restore();
		};

		const frame = (now: number) => {
			raf = window.requestAnimationFrame(frame);
			if (document.hidden) {
				last = now;
				return;
			}
			const delta = Math.min(0.05, Math.max(0, (now - last) / 1000));
			last = now;
			context.clearRect(0, 0, width, height);
			if (
				document.documentElement.dataset.reduceMotion === 'true' ||
				window.matchMedia('(prefers-reduced-motion: reduce)').matches
			) {
				return;
			}
			const dark = document.documentElement.classList.contains('dark');
			const color = dark ? '255,255,255' : '112,137,169';
			for (const flake of flakes) {
				flake.y += flake.speed * delta;
				flake.x += Math.sin(now * 0.0007 + flake.phase) * flake.sway * delta;
				if (flake.y > height + 8) {
					Object.assign(flake, makeFlake(true));
				} else if (flake.x < -12) flake.x = width + 12;
				else if (flake.x > width + 12) flake.x = -12;
				if (flake.flaky) {
					drawSnowflake(flake, `rgba(${color},${flake.alpha * 0.9})`);
				} else {
					context.beginPath();
					context.fillStyle = `rgba(${color},${flake.alpha})`;
					context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
					context.fill();
				}
			}
		};
		raf = window.requestAnimationFrame(frame);
		return () => {
			window.cancelAnimationFrame(raf);
			window.removeEventListener('resize', resize);
			context.clearRect(0, 0, width, height);
		};
	}
</script>

{#if active}
	<canvas
		bind:this={canvas}
		data-slot="snowfall-canvas"
		aria-hidden="true"
		class="pointer-events-none fixed inset-0 z-[45] h-full w-full"
	></canvas>
{/if}
