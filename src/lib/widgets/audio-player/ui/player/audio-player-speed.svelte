<script lang="ts">
	import { Gauge } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		applyVerticalWheelStep,
		createVerticalWheelState
	} from '$lib/widgets/audio-player/ui/player/audio-slider-wheel.js';
	import {
		SPEED_WHEEL_RANGE,
		SPEED_MIN_PERCENT,
		SPEED_MAX_PERCENT,
		SPEED_STEP_PERCENT,
		playbackRateFromSpeedPercent,
		speedPercentFromRate,
		speedValueText
	} from '$lib/widgets/audio-player/ui/control-parts';
	import AudioHoverSlider from './audio-hover-slider.svelte';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	let speedPercent = $derived(speedPercentFromRate(audioStore.playbackRate));
	let previousSpeed = $state<number | null>(null);

	const tooltipLabel = $derived(strings.player.speedTooltip(speedPercent));
	const triggerTitle = $derived(
		audioStore.playbackRate !== 1 ? strings.player.resetSpeed100 : tooltipLabel
	);

	function handleSliderChange(v: number) {
		audioStore.setPlaybackRate(playbackRateFromSpeedPercent(v));
	}

	const wheelState = createVerticalWheelState();
	function handleWheel(event: WheelEvent) {
		applyVerticalWheelStep(event, wheelState, {
			value: speedPercent,
			...SPEED_WHEEL_RANGE,
			onValueChange: handleSliderChange
		});
	}

	function toggleSpeed() {
		if (audioStore.playbackRate !== 1) {
			previousSpeed = audioStore.playbackRate;
			audioStore.setPlaybackRate(1);
			return;
		}
		if (previousSpeed !== null) audioStore.setPlaybackRate(previousSpeed);
	}
</script>

<AudioHoverSlider
	value={speedPercent}
	min={SPEED_MIN_PERCENT}
	max={SPEED_MAX_PERCENT}
	step={SPEED_STEP_PERCENT}
	onValueChange={handleSliderChange}
	onTriggerClick={toggleSpeed}
	groupLabel={strings.player.speedLabel}
	triggerLabel={tooltipLabel}
	{triggerTitle}
	sliderLabel={strings.player.playbackSpeedAria}
	valueText={speedValueText(speedPercent)}
	dataSlot="audio-speed-button"
	class={className}
	{size}
	{variant}
	onWheel={handleWheel}
>
	{#snippet trigger()}
		<Gauge class={cn(audioStore.playbackRate !== 1 && 'text-primary', 'size-4')} />
	{/snippet}
</AudioHoverSlider>
