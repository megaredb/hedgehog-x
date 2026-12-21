<script lang="ts">
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { cn } from '$lib/utils.js';
	import { strings } from '$lib/constants/strings';
	import { seekLeftStyle, seekPercentFromClientX } from './audio-seek-geometry.js';

	interface SeekMarker {
		id: string;
		percent: number;
		endPercent?: number;
		note?: string;
		kind?: 'bookmark' | 'illustration' | 'moment';
	}

	interface Props {
		value?: number; // 0–100
		bufferValue?: number; // 0–100
		markers?: SeekMarker[];
		disabled?: boolean;
		class?: string;
		onValueChange?: (values: number[]) => void;
		onMouseMove?: (e: MouseEvent) => void;
	}

	let {
		value = 0,
		bufferValue = 0,
		markers = [],
		disabled = false,
		class: className = '',
		onValueChange,
		onMouseMove
	}: Props = $props();

	const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;

	function handleInput(e: Event & { currentTarget: HTMLInputElement }) {
		onValueChange?.([Number(e.currentTarget.value)]);
	}

	let isPointerDown = false;
	let isDragging = $state(false);
	let isHovering = $state(false);
	let hoveredMarker = $state<SeekMarker | null>(null);
	let hoverPercent = $state(0);
	let rootEl = $state<HTMLDivElement | null>(null);

	function endInteraction() {
		if (!isPointerDown && !isDragging) return;
		isPointerDown = false;
		isDragging = false;
		audioStore.endSeek();
		if (typeof window !== 'undefined') {
			window.removeEventListener('pointerup', endInteraction, true);
			window.removeEventListener('mouseup', endInteraction, true);
			window.removeEventListener('pointercancel', endInteraction, true);
			window.removeEventListener('touchend', endInteraction, true);
			window.removeEventListener('touchcancel', endInteraction, true);
			window.removeEventListener('blur', endInteraction);
		}
	}

	function beginInteraction() {
		if (isPointerDown) return;
		isPointerDown = true;
		audioStore.beginSeek();
		if (typeof window !== 'undefined') {
			window.addEventListener('pointerup', endInteraction, true);
			window.addEventListener('mouseup', endInteraction, true);
			window.addEventListener('pointercancel', endInteraction, true);
			window.addEventListener('touchend', endInteraction, true);
			window.addEventListener('touchcancel', endInteraction, true);
			window.addEventListener('blur', endInteraction);
		}
	}

	$effect(() => () => endInteraction());

	function seekFromClientX(clientX: number) {
		if (!rootEl || disabled) return;
		const percent = seekPercentFromClientX(clientX, rootEl.getBoundingClientRect());
		onValueChange?.([percent]);
	}

	// Touch seeking is owned by non-passive listeners on the whole bar. Svelte's
	// `ontouchmove` event attributes are passive, so preventDefault() there is a
	// no-op and the browser can steal the gesture or handle the native range in
	// its own way. Owning touch here keeps drawer scrubbing deterministic in both
	// Blink and WebKit, independently of the native range appearance.
	$effect(() => {
		const el = rootEl;
		if (!el) return;
		const onTouchStart = (event: TouchEvent) => {
			if (disabled) return;
			const touch = event.touches[0];
			if (!touch) return;
			beginInteraction();
			isDragging = true;
			if (event.cancelable) event.preventDefault();
			seekFromClientX(touch.clientX);
		};
		const onTouchMove = (event: TouchEvent) => {
			if (disabled || !isPointerDown) return;
			const touch = event.touches[0];
			if (!touch) return;
			isDragging = true;
			if (event.cancelable) event.preventDefault();
			seekFromClientX(touch.clientX);
		};
		el.addEventListener('touchstart', onTouchStart, { passive: false });
		el.addEventListener('touchmove', onTouchMove, { passive: false });
		return () => {
			el.removeEventListener('touchstart', onTouchStart);
			el.removeEventListener('touchmove', onTouchMove);
		};
	});

	function handleHover(event: MouseEvent) {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		// The wrapper keeps a generous touch target, but hover/active styling may
		// only react near the actual track. Otherwise moving over the player
		// buttons just above the bar triggers the progress-bar hover.
		const distanceFromTrack = Math.abs(event.clientY - (rect.top + rect.height / 2));
		const interactive = isDragging || isPointerDown || distanceFromTrack <= 12;
		isHovering = interactive;
		if (!interactive) {
			hoveredMarker = null;
			return;
		}
		const percent = seekPercentFromClientX(event.clientX, rect);
		hoverPercent = percent;
		hoveredMarker =
			markers.find((marker) => {
				const end = marker.endPercent ?? marker.percent;
				return percent >= marker.percent - 1 && percent <= end + 1;
			}) ?? null;
	}
</script>

<div
	bind:this={rootEl}
	class={cn(
		'group relative flex w-full cursor-pointer touch-none items-center py-5 select-none',
		disabled && 'pointer-events-none opacity-50',
		className
	)}
	role="presentation"
	onmousemove={(event) => {
		handleHover(event);
		onMouseMove?.(event);
	}}
	onmouseleave={() => {
		hoveredMarker = null;
		isHovering = false;
	}}
	onpointermove={(event) => handleHover(event)}
>
	<div
		class={cn(
			'relative w-full overflow-hidden rounded-full bg-muted/60 transition-all duration-200',
			isDragging || isHovering ? 'h-2' : 'h-1'
		)}
	>
		<div
			class="absolute left-0 h-full w-full origin-left rounded-full bg-muted-foreground/40 transition-transform duration-200"
			style="transform: scaleX({Math.max(0, Math.min(100, bufferValue)) / 100})"
		></div>

		<div
			class={cn(
				'absolute left-0 h-full w-full origin-left rounded-full bg-primary',
				!isDragging && 'transition-transform duration-200'
			)}
			style="transform: scaleX({Math.max(0, Math.min(100, value)) / 100})"
		></div>

		{#each markers as marker (marker.id)}
			{@const markerClass =
				marker.kind === 'moment'
					? 'bg-emerald-500'
					: marker.kind === 'illustration'
						? 'bg-violet-500'
						: 'bg-amber-500'}
			{#if marker.endPercent && marker.endPercent > marker.percent}
				<span
					class="pointer-events-none absolute inset-y-0 bg-amber-400/50"
					style="left: {seekLeftStyle(marker.percent)}; width: {pct(
						marker.endPercent - marker.percent
					)}"
				></span>
			{/if}
			<span
				class={cn(
					'pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.9)]',
					markerClass
				)}
				style="left: {seekLeftStyle(marker.percent)}"
			></span>
			{#if marker.endPercent}
				<span
					class={cn(
						'pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.9)]',
						markerClass
					)}
					style="left: {seekLeftStyle(marker.endPercent)}"
				></span>
			{/if}
		{/each}
	</div>

	{#if hoveredMarker}
		<div
			class="pointer-events-none absolute bottom-full left-0 z-[100] mb-1 w-max max-w-[16rem] -translate-x-1/2 rounded-md border border-amber-500/40 bg-popover px-2.5 py-1 text-left text-[11px] font-semibold break-words whitespace-normal text-popover-foreground shadow-lg"
			style="left: clamp(8rem, {pct(hoverPercent)}, calc(100% - 8rem))"
		>
			{hoveredMarker.note || strings.player.bookmarkFallback}
		</div>
	{/if}

	<div
		class={cn(
			'pointer-events-none absolute top-1/2 z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-sm',
			isDragging || isHovering ? 'scale-100 opacity-100' : 'scale-0 opacity-0',
			!isDragging && 'transition-all duration-200'
		)}
		style="left: {seekLeftStyle(value)}"
	></div>

	<input
		type="range"
		min="0"
		max="100"
		step="0.1"
		{value}
		{disabled}
		aria-valuenow={value}
		class="seek-range-input absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
		oninput={handleInput}
		onchange={endInteraction}
		onpointerdown={(e) => {
			beginInteraction();
			handleHover(e);
		}}
		onpointermove={(e) => {
			if (isPointerDown && e.buttons !== 0) isDragging = true;
			else if (isPointerDown && e.pointerType === 'mouse' && e.buttons === 0) endInteraction();
		}}
		onpointerup={endInteraction}
		onpointercancel={endInteraction}
	/>
</div>

<style>
	/*
	 * The native range stays invisible but drives mouse/touch dragging. Giving its
	 * thumb the same 14px size as the visual thumb makes the browser map the
	 * pointer to the same 0–100 travel as `audio-seek-geometry.ts` (7px inset).
	 */
	.seek-range-input {
		-webkit-appearance: none;
		appearance: none;
		background: transparent;
		border: 0;
		padding: 0;
		margin: 0;
	}

	.seek-range-input::-webkit-slider-runnable-track {
		height: 2px;
		background: transparent;
	}

	.seek-range-input::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}

	.seek-range-input::-moz-range-track {
		height: 2px;
		background: transparent;
	}

	.seek-range-input::-moz-range-thumb {
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}
</style>
