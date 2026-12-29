<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import { cn } from '$lib/shared/lib/cn';
	import AudioSeekSlider from '$lib/widgets/audio-player/ui/player/audio-seek-slider.svelte';
	import { seekPlaybackPercents, type SeekMarker } from '$lib/widgets/audio-player/ui/seek-parts';

	interface Props {
		class?: string;
		markers?: SeekMarker[];
		mostReplayed?: number[] | null;
		suppressTooltip?: boolean;
	}

	let {
		class: className = '',
		markers = [],
		mostReplayed = null,
		suppressTooltip = false
	}: Props = $props();

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));
	const percents = $derived(
		seekPlaybackPercents({
			currentTime: audioStore.currentTime,
			bufferedTime: audioStore.bufferedTime,
			duration: audioStore.duration,
			live: isLiveStream
		})
	);

	function handleValueChange(values: number[]) {
		if (!isLiveStream && values[0] !== undefined && audioStore.duration > 0) {
			audioStore.seek((values[0] / 100) * audioStore.duration);
		}
	}
</script>

<AudioSeekSlider
	class={cn('min-w-20 flex-1', className)}
	disabled={isLiveStream}
	value={percents.progress}
	bufferValue={percents.buffered}
	{markers}
	{mostReplayed}
	{suppressTooltip}
	onValueChange={handleValueChange}
/>
