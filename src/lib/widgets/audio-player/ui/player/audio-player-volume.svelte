<script lang="ts">
	import { Volume, Volume1, Volume2, VolumeX } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		applyVerticalWheelStep,
		createVerticalWheelState
	} from '$lib/widgets/audio-player/ui/player/audio-slider-wheel.js';
	import {
		VOLUME_WHEEL_RANGE,
		VolumePanel,
		volumeAriaLabel,
		volumeIconKind,
		volumeLevelFromPercent,
		volumeMuteTransition,
		volumePercentFromLevel,
		volumeTooltipLabel
	} from '$lib/widgets/audio-player/ui/control-parts';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	let open = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;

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
		if (v === undefined) return;
		audioStore.setVolume({ volume: volumeLevelFromPercent(v) });
		if (volumeMuteTransition(v, audioStore.isMuted)) audioStore.toggleMute();
	}

	const wheelState = createVerticalWheelState();
	function handleWheel(event: WheelEvent) {
		applyVerticalWheelStep(event, wheelState, {
			value: volumePercent,
			...VOLUME_WHEEL_RANGE,
			onValueChange: handleSliderChange
		});
	}

	function show() {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = null;
		}
		open = true;
	}

	function hide() {
		if (closeTimer) clearTimeout(closeTimer);
		closeTimer = setTimeout(() => {
			open = false;
			closeTimer = null;
		}, 300);
	}

	function toggleMute() {
		audioStore.toggleMute();
	}

	function handleFocusOut(event: FocusEvent) {
		const next = event.relatedTarget as Node | null;
		if (next && (event.currentTarget as HTMLElement).contains(next)) return;
		hide();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			open = false;
			(document.querySelector('[data-slot="audio-volume-button"]') as HTMLElement | null)?.focus();
		}
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class={cn('relative hidden md:flex', className)}
	role="group"
	aria-label={strings.player.volume}
	onmouseenter={show}
	onmouseleave={hide}
	onfocusin={show}
	onfocusout={handleFocusOut}
	onkeydown={handleKeydown}
>
	<!-- Hover already opened the panel; a click must not immediately close it. -->
	<Button
		class="shrink-0"
		data-slot="audio-volume-button"
		{size}
		{variant}
		onclick={show}
		aria-expanded={open}
		aria-controls="audio-volume-panel"
		aria-label={volumeAriaLabel(audioStore.isMuted)}
		title={tooltipLabel}
	>
		<VolumeIcon class={cn(audioStore.isMuted && 'opacity-40', 'text-primary')} />
	</Button>

	{#if open}
		<div
			class="absolute right-0 bottom-full z-50 pb-2"
			role="group"
			aria-label={strings.player.volumeSliderAria}
			onwheel={handleWheel}
			onmouseenter={show}
			onmouseleave={hide}
		>
			<VolumePanel
				percent={volumePercent}
				muted={audioStore.isMuted}
				onValueChange={handleSliderChange}
				onToggleMute={toggleMute}
			/>
		</div>
	{/if}
</div>
