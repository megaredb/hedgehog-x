<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import { cn } from '$lib/shared/lib/cn';
	import AudioSeekSlider from '$lib/widgets/audio-player/ui/player/audio-seek-slider.svelte';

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
