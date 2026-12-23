<script lang="ts">
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { htmlAudio } from '$lib/html-audio.js';
	import { cn } from '$lib/utils.js';
	import AudioSeekSlider from './audio-seek-slider.svelte';

	interface Props {
		class?: string;
		markers?: Array<{
			id: string;
			percent: number;
			endPercent?: number;
			note?: string;
			kind?: 'bookmark' | 'illustration' | 'moment';
		}>;
		mostReplayed?: number[] | null;
	}

	let { class: className = '', markers = [], mostReplayed = null }: Props = $props();

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));

	const progress = $derived(() => {
		if (isLiveStream) return 100;
		if (!audioStore.duration) return 0;
		return (audioStore.currentTime / audioStore.duration) * 100;
	});

	const bufferedProgress = $derived(() => {
		if (isLiveStream) return 100;
		if (!audioStore.duration) return 0;
		return (audioStore.bufferedTime / audioStore.duration) * 100;
	});

	function handleValueChange(values: number[]) {
		if (!isLiveStream && values[0] !== undefined && audioStore.duration > 0) {
			audioStore.seek((values[0] / 100) * audioStore.duration);
		}
	}
</script>

<AudioSeekSlider
	class={cn('min-w-20 flex-1', className)}
	disabled={isLiveStream}
	value={progress()}
	bufferValue={bufferedProgress()}
	{markers}
	{mostReplayed}
	onValueChange={handleValueChange}
/>
