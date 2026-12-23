<script lang="ts">
	import { Radio } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import { cn } from '$lib/shared/lib/cn';

	interface Props {
		remaining?: boolean;
		class?: string;
		programTime?: number | null;
		programDuration?: number | null;
		/** Broadcast program bar is active and the user chose chapter-local time. */
		showChapterTime?: boolean;
		/** When set, clicking the broadcast time display toggles every time display. */
		onToggleTime?: (() => void) | null;
		[key: string]: unknown;
	}

	let {
		remaining = false,
		class: className = '',
		programTime = null,
		programDuration = null,
		showChapterTime = false,
		onToggleTime = null,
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
	const showingProgramTime = $derived(hasProgramTime && !showChapterTime);
	const effectiveCurrentTime = $derived(showingProgramTime ? programTime! : audioStore.currentTime);
	const effectiveDuration = $derived(showingProgramTime ? programDuration! : audioStore.duration);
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
	const toggleable = $derived(hasProgramTime && Boolean(onToggleTime));
	const toggleTitle = $derived(
		showChapterTime ? 'Показать общее время эфира' : 'Показать время главы'
	);
	const toggleAriaLabel = $derived.by(() => {
		if (!hasProgramTime) return undefined;
		const total = formatPlayerTime(effectiveDuration);
		const label = showChapterTime
			? remaining
				? `Осталось в главе ${formattedRemaining}`
				: `Время главы ${formattedCurrentTime} из ${total}`
			: remaining
				? `Осталось в эфире ${formattedRemaining}`
				: `Время эфира ${formattedCurrentTime} из ${total}`;
		return `${label}. ${toggleTitle}`;
	});

	const baseClass = $derived(
		cn(
			'min-w-12 shrink-0 px-1.5 text-left font-mono text-sm tabular-nums',
			remaining && 'text-right',
			showLiveIcon && 'flex items-center gap-1 text-xs text-red-500',
			className
		)
	);
	const toggleClass = $derived(
		cn(
			baseClass,
			'cursor-pointer appearance-none rounded-sm border-0 bg-transparent transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/70'
		)
	);
</script>

{#snippet displayContent()}
	{#if showLiveIcon}
		<Radio class="size-3 animate-pulse" />
	{/if}
	{timeValue}
{/snippet}

{#if toggleable}
	<button
		type="button"
		class={toggleClass}
		data-live={isLiveStream ? 'true' : undefined}
		data-remaining={remaining ? 'true' : undefined}
		data-time-mode={showChapterTime ? 'chapter' : 'program'}
		data-slot="audio-time-display"
		aria-label={toggleAriaLabel}
		title={toggleTitle}
		onclick={() => onToggleTime?.()}
		{...rest}
	>
		{@render displayContent()}
	</button>
{:else}
	<time
		class={baseClass}
		data-live={isLiveStream ? 'true' : undefined}
		data-remaining={remaining ? 'true' : undefined}
		data-slot="audio-time-display"
		{...rest}
	>
		{@render displayContent()}
	</time>
{/if}
