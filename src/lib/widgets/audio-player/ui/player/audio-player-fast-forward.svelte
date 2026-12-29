<script lang="ts">
	import { FastForward } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';
	import {
		createSeekHold,
		fastForwardTarget,
		isFastForwardDisabled,
		seekButtonLabel
	} from '$lib/widgets/audio-player/ui/control-parts';
	import AudioPlayerButton from '$lib/widgets/audio-player/ui/player/audio-player-button.svelte';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		onclick?: (e: MouseEvent) => void;
		[key: string]: unknown;
	}

	let {
		class: className = '',
		size = 'icon',
		variant = 'ghost',
		onclick,
		...rest
	}: Props = $props();

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));
	const isDisabled = $derived(
		isFastForwardDisabled({
			hasTrack: Boolean(audioStore.currentTrack),
			isLive: isLiveStream,
			currentTime: audioStore.currentTime,
			duration: audioStore.duration
		})
	);
	const tooltipLabel = $derived(seekButtonLabel('fast-forward', isLiveStream));

	const seekHold = createSeekHold({
		canEngage: () => Boolean(audioStore.currentTrack) && !isLiveStream,
		now: () => Date.now(),
		schedule: (callback, delayMs) => setTimeout(callback, delayMs),
		cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
		getPlaybackRate: () => audioStore.playbackRate,
		setPlaybackRate: (rate) => audioStore.setPlaybackRate(rate),
		isPlaying: () => audioStore.isPlaying,
		play: () => audioStore.play(),
		pause: () => audioStore.pause()
	});

	function startHold() {
		if (isDisabled || isLiveStream) return;
		seekHold.pointerDown();
	}

	function endHold() {
		seekHold.release();
	}

	function handleClick() {
		if (seekHold.isClickIgnored()) return;
		if (!isLiveStream) {
			audioStore.seek(
				fastForwardTarget(audioStore.currentTime, audioStore.duration, audioStore.seekStep)
			);
		}
	}

	$effect(() => () => seekHold.dispose());
</script>

<AudioPlayerButton
	class={className}
	dataSlot="audio-fast-forward-button"
	label={tooltipLabel}
	disabled={isDisabled}
	{size}
	{variant}
	{...rest}
	onclick={(e) => {
		onclick?.(e);
		handleClick();
	}}
	onpointerdown={startHold}
	onpointerup={endHold}
	onpointercancel={endHold}
	onpointerleave={endHold}
	oncontextmenu={(e: MouseEvent) => e.preventDefault()}
>
	<FastForward fill="currentColor" />
</AudioPlayerButton>
