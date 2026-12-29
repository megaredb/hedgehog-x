<script lang="ts">
	import { Loader2, Pause, Play } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		chapterNumber: number;
		chapterTitle: string;
		isAvailable: boolean;
		isPlayable: boolean;
		isCurrent: boolean;
		isPlaying: boolean;
		isLoading: boolean;
		onplay: () => void;
	}
	let {
		chapterNumber,
		chapterTitle,
		isAvailable,
		isPlayable,
		isCurrent,
		isPlaying,
		isLoading,
		onplay
	}: Props = $props();
</script>

<button
	type="button"
	disabled={!isPlayable}
	onclick={(e) => {
		e.stopPropagation();
		onplay();
	}}
	class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-200 sm:h-9 sm:w-9 {isCurrent
		? 'scale-105 bg-primary text-primary-foreground shadow-sm'
		: isAvailable
			? 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground'
			: 'bg-muted text-muted-foreground'}"
	aria-label={isPlaying
		? strings.volume.pauseChapterAria(chapterNumber, chapterTitle)
		: strings.volume.playChapterAria(chapterNumber, chapterTitle)}
>
	{#if isLoading}
		<Loader2 class="h-4 w-4 animate-spin group-hover:hidden" />
		{#if isPlaying}
			<Pause class="hidden h-4 w-4 fill-current group-hover:block" />
		{:else}
			<Play class="ml-0.5 hidden h-4 w-4 fill-current group-hover:block" />
		{/if}
	{:else if isPlaying}
		<Pause class="h-4 w-4 fill-current" />
	{:else if isCurrent}
		<Play class="ml-0.5 h-4 w-4 fill-current" />
	{:else}
		<span class="group-hover:hidden">{chapterNumber}</span>
		<Play class="ml-0.5 hidden h-4 w-4 fill-current group-hover:block" />
	{/if}
</button>
