<script lang="ts">
	import { untrack } from 'svelte';
	import { Pause, Play, RotateCcw, RotateCw } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { AdminChapterMoment } from '../types';
	import ChapterTimelineBar from './ChapterTimelineBar.svelte';
	import {
		clampStudioSeek,
		effectiveStudioDuration,
		type ChapterStudioPlayerApi
	} from './chapter-timeline';

	interface Props {
		src: string;
		chapterDuration: number;
		moments: AdminChapterMoment[];
		resetKey: string;
		currentTime?: number;
		effectiveDuration?: number;
		onready?: (api: ChapterStudioPlayerApi) => void;
	}

	let {
		src,
		chapterDuration,
		moments,
		resetKey,
		currentTime = $bindable(0),
		effectiveDuration = $bindable(0),
		onready
	}: Props = $props();

	let audioEl = $state<HTMLAudioElement | null>(null);
	let isPlaying = $state(false);
	let mediaDuration = $state(0);
	let playbackRate = $state(1);

	const playbackRates = [1, 1.25, 1.5, 2];

	$effect(() => {
		effectiveDuration = effectiveStudioDuration(mediaDuration, chapterDuration);
	});

	$effect(() => {
		if (audioEl) {
			audioEl.playbackRate = playbackRate;
		}
	});

	let lastResetKey = untrack(() => resetKey);

	$effect(() => {
		// Reset playhead when chapter/version changes
		if (resetKey === lastResetKey) return;
		lastResetKey = resetKey;
		currentTime = 0;
		mediaDuration = 0;
		isPlaying = false;
	});

	$effect(() => {
		onready?.({ seekTo });
	});

	function togglePlay() {
		if (!audioEl || !src) return;
		if (audioEl.paused) void audioEl.play().catch(() => {});
		else audioEl.pause();
	}

	function seekTo(seconds: number) {
		if (!audioEl) return;
		const clamped = clampStudioSeek(seconds, effectiveDuration);
		audioEl.currentTime = clamped;
		currentTime = clamped;
	}
</script>

<audio
	bind:this={audioEl}
	{src}
	preload="metadata"
	onplay={() => (isPlaying = true)}
	onpause={() => (isPlaying = false)}
	onended={() => (isPlaying = false)}
	ondurationchange={() => {
		if (audioEl && Number.isFinite(audioEl.duration)) mediaDuration = audioEl.duration;
	}}
	ontimeupdate={() => {
		if (audioEl) currentTime = audioEl.currentTime;
	}}
></audio>

<div class="flex flex-wrap items-center justify-between gap-2">
	<div class="flex items-center gap-1.5">
		<Button
			type="button"
			size="icon-sm"
			variant="outline"
			onclick={() => seekTo(currentTime - 5)}
			disabled={!src}
			title="-5 секунд"
		>
			<RotateCcw class="h-3.5 w-3.5" />
		</Button>
		<Button type="button" size="sm" class="gap-1.5" onclick={togglePlay} disabled={!src}>
			{#if isPlaying}
				<Pause class="h-3.5 w-3.5" />
				Пауза
			{:else}
				<Play class="h-3.5 w-3.5" />
				Слушать
			{/if}
		</Button>
		<Button
			type="button"
			size="icon-sm"
			variant="outline"
			onclick={() => seekTo(currentTime + 5)}
			disabled={!src}
			title="+5 секунд"
		>
			<RotateCw class="h-3.5 w-3.5" />
		</Button>
	</div>

	<div class="flex items-center gap-1.5">
		<span class="font-mono text-xs tabular-nums">
			{formatDuration(currentTime)} / {formatDuration(effectiveDuration)}
		</span>
		<div class="flex rounded-md border border-input p-0.5">
			{#each playbackRates as rate (rate)}
				<button
					type="button"
					class="rounded px-1.5 py-0.5 text-[11px] font-medium transition {playbackRate === rate
						? 'bg-primary text-primary-foreground'
						: 'text-muted-foreground hover:text-foreground'}"
					onclick={() => (playbackRate = rate)}
				>
					{rate}×
				</button>
			{/each}
		</div>
	</div>
</div>

<ChapterTimelineBar duration={effectiveDuration} {currentTime} {moments} onseek={seekTo} />
