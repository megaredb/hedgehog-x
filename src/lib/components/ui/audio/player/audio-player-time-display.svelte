<script lang="ts">
	import { Radio } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { htmlAudio } from '$lib/html-audio.js';
	import { cn } from '$lib/utils.js';

	interface Props {
		remaining?: boolean;
		class?: string;
		programTime?: number | null;
		programDuration?: number | null;
		[key: string]: unknown;
	}

	let {
		remaining = false,
		class: className = '',
		programTime = null,
		programDuration = null,
		...rest
	}: Props = $props();

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));

	function formatPlayerTime(seconds: number): string {
		const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
		const hours = Math.floor(safe / 3600);
		const minutes = Math.floor((safe % 3600) / 60);
		return `${hours}:${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
	}

	const hasProgramTime = $derived(
		typeof programTime === 'number' &&
			Number.isFinite(programTime) &&
			typeof programDuration === 'number' &&
			Number.isFinite(programDuration)
	);
	const effectiveCurrentTime = $derived(hasProgramTime ? programTime! : audioStore.currentTime);
	const effectiveDuration = $derived(hasProgramTime ? programDuration! : audioStore.duration);
	const formattedCurrentTime = $derived(formatPlayerTime(effectiveCurrentTime));
	const formattedRemaining = $derived(
		formatPlayerTime(Math.max(0, effectiveDuration - effectiveCurrentTime))
	);

	const timeValue = $derived.by(() => {
		if (isLiveStream && !hasProgramTime && remaining) return 'LIVE';
		if (isLiveStream && !hasProgramTime && !remaining) return formattedCurrentTime;
		return remaining ? formattedRemaining : formattedCurrentTime;
	});

	const showLiveIcon = $derived(isLiveStream && !hasProgramTime && remaining);
</script>

<time
	class={cn(
		'min-w-12 shrink-0 px-1.5 text-left font-mono text-sm tabular-nums',
		remaining && 'text-right',
		showLiveIcon && 'flex items-center gap-1 text-xs text-red-500',
		className
	)}
	data-live={isLiveStream ? 'true' : undefined}
	data-remaining={remaining ? 'true' : undefined}
	data-slot="audio-time-display"
	{...rest}
>
	{#if showLiveIcon}
		<Radio class="size-3 animate-pulse" />
	{/if}
	{timeValue}
</time>
