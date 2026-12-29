<script lang="ts">
	import { onMount } from 'svelte';
	import { cn } from '$lib/shared/lib/cn';
	import { marqueeDurationSeconds, measureMarquee } from '$lib/shared/ui/marquee-text-utils';

	let { text, class: className = '' }: { text: string; class?: string } = $props();

	let viewport = $state<HTMLSpanElement | null>(null);
	let measureEl = $state<HTMLSpanElement | null>(null);
	let distance = $state(0);
	let overflow = $state(false);

	const duration = $derived(marqueeDurationSeconds(distance));

	function measure() {
		if (!viewport || !measureEl) return;
		const next = measureMarquee(measureEl.scrollWidth, viewport.clientWidth);
		distance = next.distance;
		overflow = next.overflow;
	}

	onMount(() => {
		measure();
		const observer = new ResizeObserver(measure);
		if (viewport) observer.observe(viewport);
		if (measureEl) observer.observe(measureEl);
		return () => observer.disconnect();
	});
</script>

<span
	bind:this={viewport}
	class={cn('marquee-text', overflow && 'is-overflow', className)}
	title={text}
>
	<span class="marquee-measure" bind:this={measureEl} aria-hidden="true">{text}</span>
	<span
		class="marquee-track"
		style="--marquee-distance: -{distance}px; --marquee-duration: {duration}s"
	>
		{text}
	</span>
</span>

<style>
	.marquee-text {
		position: relative;
		display: block;
		min-width: 0;
		max-width: 100%;
		overflow: hidden;
		white-space: nowrap;
	}

	.marquee-text.is-overflow {
		-webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 12px), transparent 100%);
		mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 12px), transparent 100%);
	}

	.marquee-measure {
		position: absolute;
		top: 0;
		left: 0;
		visibility: hidden;
		pointer-events: none;
		white-space: nowrap;
	}

	.marquee-track {
		display: block;
		width: max-content;
		min-width: 100%;
		will-change: transform;
	}

	.marquee-text.is-overflow .marquee-track {
		animation: marquee-scroll var(--marquee-duration, 9s) linear 1s infinite;
	}

	.marquee-text:not(.is-overflow) .marquee-track {
		width: 100%;
		min-width: 0;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.marquee-text:hover .marquee-track,
	.marquee-text:focus-within .marquee-track {
		animation-play-state: paused;
	}

	@keyframes marquee-scroll {
		0%,
		12% {
			transform: translateX(0);
		}
		88%,
		100% {
			transform: translateX(var(--marquee-distance));
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.marquee-text.is-overflow .marquee-track {
			animation: none;
			text-overflow: ellipsis;
		}
	}
</style>
