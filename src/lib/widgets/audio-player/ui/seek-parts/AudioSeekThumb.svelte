<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	import { seekLeftStyle } from './seek-geometry';

	interface Props {
		value: number;
		hasMostReplayed: boolean;
		isDragging: boolean;
		isHovering: boolean;
	}

	let { value, hasMostReplayed, isDragging, isHovering }: Props = $props();

	const active = $derived(isDragging || isHovering);
</script>

<div
	class={cn(
		'pointer-events-none absolute z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-sm',
		active ? 'scale-100 opacity-100' : 'scale-0 opacity-0',
		!isDragging && 'transition-all duration-200'
	)}
	style="left: {seekLeftStyle(value)}; top: {hasMostReplayed ? (active ? '34px' : '32px') : '50%'}"
></div>
