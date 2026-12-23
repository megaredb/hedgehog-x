<script lang="ts">
	import { CalendarDays, Radio } from '@lucide/svelte';

	type Tone = 'live' | 'scheduled' | 'replay';

	let { src, alt, tone = 'replay' }: { src: string | null; alt: string; tone?: Tone } = $props();

	let failedSrc = $state<string | null>(null);
	const failed = $derived(Boolean(src) && failedSrc === src);

	function checkFailed(node: HTMLImageElement) {
		if (node.complete && node.naturalWidth === 0) failedSrc = src;
	}

	const fallbackSurface = $derived(
		tone === 'live'
			? 'bg-linear-to-br from-red-500/20 to-background'
			: tone === 'scheduled'
				? 'bg-linear-to-br from-amber-500/20 to-background'
				: 'bg-linear-to-br from-primary/15 to-background'
	);
	const fallbackIconClass = $derived(
		tone === 'live'
			? 'text-red-500/60'
			: tone === 'scheduled'
				? 'text-amber-500/60'
				: 'text-primary/50'
	);
	const FallbackIcon = $derived(tone === 'scheduled' ? CalendarDays : Radio);
</script>

{#if src && !failed}
	<img
		{src}
		{alt}
		class="h-full w-full object-cover transition duration-700 group-hover:scale-105"
		loading="lazy"
		onerror={() => (failedSrc = src)}
		use:checkFailed
	/>
{:else}
	<div class="flex h-full items-center justify-center {fallbackSurface}">
		<FallbackIcon class="h-12 w-12 {fallbackIconClass}" />
	</div>
{/if}
