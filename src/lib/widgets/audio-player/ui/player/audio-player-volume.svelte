<script lang="ts">
	import { Volume, Volume1, Volume2, VolumeX } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button';
	import { Slider } from '$lib/shared/ui/slider';
	import { strings } from '$lib/shared/constants';
	import {
		applyVerticalWheelStep,
		createVerticalWheelState
	} from '$lib/widgets/audio-player/ui/player/audio-slider-wheel.js';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	let open = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;

	let volumePercent = $derived(Math.round(audioStore.volume * 100));

	const VolumeIcon = $derived.by(() => {
		if (audioStore.isMuted || audioStore.volume === 0) return VolumeX;
		if (volumePercent < 33) return Volume;
		if (volumePercent < 66) return Volume1;
		return Volume2;
	});

	const tooltipLabel = $derived(
		audioStore.isMuted ? strings.player.mutedTooltip : strings.player.volumeTooltip(volumePercent)
	);

	function handleSliderChange(v: number) {
		if (v === undefined) return;
		audioStore.setVolume({ volume: v / 100 });
		if (v === 0 && !audioStore.isMuted) audioStore.toggleMute();
		if (v > 0 && audioStore.isMuted) audioStore.toggleMute();
	}
	const wheelState = createVerticalWheelState();
	function handleWheel(event: WheelEvent) {
		applyVerticalWheelStep(event, wheelState, {
			value: volumePercent,
			min: 0,
			max: 100,
			step: 1,
			wheelStep: 5,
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
		aria-label={audioStore.isMuted ? strings.player.unmuteAria : strings.player.muteAria}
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
			<div
				id="audio-volume-panel"
				class="flex flex-col items-center gap-2 rounded-xl border border-border/60 bg-popover p-2 text-popover-foreground shadow-lg"
			>
				<button
					type="button"
					aria-label={audioStore.isMuted ? strings.player.unmuteAria : strings.player.muteAria}
					class={cn(
						'size-4 shrink-0 cursor-pointer',
						audioStore.isMuted ? 'opacity-40' : 'opacity-60'
					)}
					onclick={toggleMute}
				>
					<VolumeX class="size-4" />
				</button>

				<Slider
					type="single"
					orientation="vertical"
					aria-label={strings.player.volume}
					aria-valuetext={`${volumePercent}%`}
					class="h-24"
					max={100}
					min={0}
					value={volumePercent}
					onValueChange={handleSliderChange}
				/>

				<Volume2 aria-hidden="true" class="size-4 shrink-0 opacity-60" />
				<span class="font-mono text-xs tabular-nums">{volumePercent}%</span>
			</div>
		</div>
	{/if}
</div>
