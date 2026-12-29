<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/shared/lib/cn';
	import { seekTooltipLeft } from './seek-geometry';
	import { measureSeekTooltip } from './seek-tooltip';

	interface Props {
		anchorX: number;
		anchorTop: number;
		viewportWidth: number;
		/** Gap (px) between the anchor's top edge and the tooltip's bottom edge. */
		offset?: number;
		/** Width assumed until the tooltip has been measured. */
		fallbackWidth?: number;
		slotName?: string;
		class?: string;
		/** Reactive content key: changing it re-measures the tooltip. */
		measureKey?: unknown;
		children: Snippet;
	}

	let {
		anchorX,
		anchorTop,
		viewportWidth,
		offset = 4,
		fallbackWidth = 0,
		slotName,
		class: className = '',
		measureKey,
		children
	}: Props = $props();

	let element = $state<HTMLDivElement | null>(null);
	let measuredWidth = $state(0);

	$effect(() => {
		void measureKey;
		const node = element;
		if (!node) return;
		const width = measureSeekTooltip(node);
		if (width !== measuredWidth) measuredWidth = width;
	});

	const left = $derived(seekTooltipLeft(anchorX, measuredWidth, viewportWidth, 8, fallbackWidth));
</script>

<div
	bind:this={element}
	popover="manual"
	data-slot={slotName}
	class={cn(
		'pointer-events-none fixed z-[120] m-0 w-max max-w-[calc(100vw-1rem)] border bg-popover text-left text-popover-foreground shadow-lg',
		className
	)}
	style="left: {left}px; top: {anchorTop -
		offset}px; right: auto; bottom: auto; margin: 0; transform: translateY(-100%);"
	role="presentation"
	aria-hidden="true"
>
	{@render children()}
</div>
