<script lang="ts">
	import { Radio } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import { cn } from '$lib/shared/lib/cn';
	import { buildTimeDisplayModel } from '$lib/widgets/audio-player/ui/control-parts';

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
	const model = $derived(
		buildTimeDisplayModel({
			currentTime: audioStore.currentTime,
			duration: audioStore.duration,
			isLive: isLiveStream,
			remaining,
			programTime,
			programDuration,
			showChapterTime,
			hasToggle: Boolean(onToggleTime)
		})
	);

	const baseClass = $derived(
		cn(
			'min-w-12 shrink-0 px-1.5 text-left font-mono text-sm tabular-nums',
			remaining && 'text-right',
			model.showLiveIcon && 'flex items-center gap-1 text-xs text-red-500',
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
	{#if model.showLiveIcon}
		<Radio class="size-3 animate-pulse" />
	{/if}
	{model.value}
{/snippet}

{#if model.toggleable}
	<button
		type="button"
		class={toggleClass}
		data-live={isLiveStream ? 'true' : undefined}
		data-remaining={remaining ? 'true' : undefined}
		data-time-mode={showChapterTime ? 'chapter' : 'program'}
		data-slot="audio-time-display"
		aria-label={model.toggleAriaLabel}
		title={model.toggleTitle}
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
