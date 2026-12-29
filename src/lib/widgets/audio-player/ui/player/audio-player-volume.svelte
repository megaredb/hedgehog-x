<script lang="ts">
	import { Volume, Volume1, Volume2, VolumeX } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		applyVerticalWheelStep,
		createVerticalWheelState
	} from '$lib/widgets/audio-player/ui/player/audio-slider-wheel.js';
	import {
		VOLUME_WHEEL_RANGE,
		volumeAriaLabel,
		volumeIconKind,
		volumeLevelFromPercent,
		volumePercentFromLevel,
		volumeTooltipLabel,
		volumeValueText
	} from '$lib/widgets/audio-player/ui/control-parts';
	import AudioHoverSlider from './audio-hover-slider.svelte';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	// Remember the last audible level so a click on the mute button restores it
	// after the slider (or another path) has set volume to zero.
	let lastAudibleVolume = $state(audioStore.volume > 0 ? audioStore.volume : 1);
	$effect(() => {
		if (!audioStore.isMuted && audioStore.volume > 0) lastAudibleVolume = audioStore.volume;
	});

	let volumePercent = $derived(volumePercentFromLevel(audioStore.volume));

	const VolumeIcon = $derived.by(() => {
		switch (volumeIconKind(audioStore.isMuted, audioStore.volume)) {
			case 'muted':
				return VolumeX;
			case 'low':
				return Volume;
			case 'medium':
				return Volume1;
			default:
				return Volume2;
		}
	});

	const tooltipLabel = $derived(volumeTooltipLabel(audioStore.isMuted, volumePercent));

	function handleSliderChange(v: number) {
		audioStore.setVolume({ volume: volumeLevelFromPercent(v) });
	}

	const wheelState = createVerticalWheelState();
	function handleWheel(event: WheelEvent) {
		applyVerticalWheelStep(event, wheelState, {
			value: volumePercent,
			...VOLUME_WHEEL_RANGE,
			onValueChange: handleSliderChange
		});
	}

	function toggleMute() {
		if (audioStore.isMuted) {
			if (audioStore.volume === 0) {
				audioStore.setVolume({ volume: lastAudibleVolume });
				return;
			}
			audioStore.toggleMute();
			return;
		}
		audioStore.toggleMute();
	}
</script>

<AudioHoverSlider
	value={volumePercent}
	min={0}
	max={100}
	step={1}
	onValueChange={handleSliderChange}
	onTriggerClick={toggleMute}
	groupLabel={strings.player.volume}
	triggerLabel={volumeAriaLabel(audioStore.isMuted)}
	triggerTitle={tooltipLabel}
	sliderLabel={strings.player.volumeSliderAria}
	valueText={volumeValueText(volumePercent)}
	dataSlot="audio-volume-button"
	class={className}
	{size}
	{variant}
	onWheel={handleWheel}
>
	{#snippet trigger()}
		<VolumeIcon class={cn(audioStore.isMuted && 'opacity-40', 'text-primary')} />
	{/snippet}
</AudioHoverSlider>
