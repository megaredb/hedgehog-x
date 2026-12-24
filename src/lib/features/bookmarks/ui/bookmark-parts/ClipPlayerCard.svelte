<script lang="ts">
	import { Loader2, Pause, Play, RotateCcw } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import ClipWaveform from './ClipWaveform.svelte';

	interface Props {
		startSeconds: number;
		duration: number;
		bars: number[];
		percent: number;
		elapsed: number;
		isPlaying: boolean;
		isLoading: boolean;
		loadError: string;
		onTogglePlay: () => void;
		onSeek: (ratio: number) => void;
		onReplay: () => void;
	}

	let {
		startSeconds,
		duration,
		bars,
		percent,
		elapsed,
		isPlaying,
		isLoading,
		loadError,
		onTogglePlay,
		onSeek,
		onReplay
	}: Props = $props();
</script>

<div class="space-y-4 rounded-2xl border border-border/60 bg-background/70 p-4 sm:p-5">
	<div class="flex items-center gap-3">
		<Button
			size="icon"
			class="h-12 w-12 shrink-0 rounded-full shadow-md"
			onclick={onTogglePlay}
			aria-label={isPlaying ? strings.clipPage.pauseAria : strings.clipPage.playClipAria}
		>
			{#if isLoading}
				<Loader2 class="h-5 w-5 animate-spin" />
			{:else if isPlaying}
				<Pause class="h-5 w-5 fill-current" />
			{:else}
				<Play class="ml-0.5 h-5 w-5 fill-current" />
			{/if}
		</Button>

		<!-- Interactive waveform strictly scoped to [startSeconds, endSeconds] -->
		<ClipWaveform {bars} {percent} {elapsed} {startSeconds} {duration} {onSeek} />

		<Button
			variant="ghost"
			size="icon"
			class="h-9 w-9 shrink-0 rounded-full text-muted-foreground"
			onclick={onReplay}
			title={strings.clipPage.fromStartTitle}
			aria-label={strings.clipPage.fromStartAria}
		>
			<RotateCcw class="h-4 w-4" />
		</Button>
	</div>

	{#if loadError}
		<p class="text-xs text-destructive" role="alert">{loadError}</p>
	{/if}
</div>
