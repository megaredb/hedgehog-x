<script lang="ts">
	import { Gauge } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import * as DropdownMenu from '$lib/shared/ui/dropdown-menu';
	import * as Tooltip from '$lib/shared/ui/tooltip';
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

	let speedPercent = $derived(Math.round(audioStore.playbackRate * 100));

	const tooltipLabel = $derived(strings.player.speedTooltip(speedPercent));

	function handleSliderChange(v: number) {
		if (v === undefined) return;
		audioStore.setPlaybackRate(v / 100);
	}
	const wheelState = createVerticalWheelState();
	function handleWheel(event: WheelEvent) {
		applyVerticalWheelStep(event, wheelState, {
			value: speedPercent,
			min: 25,
			max: 200,
			step: 5,
			wheelStep: 5,
			onValueChange: handleSliderChange
		});
	}

	function resetSpeed() {
		audioStore.setPlaybackRate(1);
	}
</script>

<DropdownMenu.Root>
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props: tooltipProps })}
				<DropdownMenu.Trigger {...tooltipProps}>
					{#snippet child({ props: dropdownProps })}
						<Button
							class={cn('hidden md:flex', className)}
							data-slot="audio-speed-button"
							aria-label={tooltipLabel}
							{size}
							{variant}
							{...dropdownProps}
						>
							<Gauge class={cn(audioStore.playbackRate !== 1 && 'text-primary', 'size-4')} />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4}>{tooltipLabel}</Tooltip.Content>
	</Tooltip.Root>

	<DropdownMenu.Content
		align="center"
		onwheel={handleWheel}
		class={cn('flex min-w-8 flex-col gap-1.5 p-1.5', className)}
	>
		<div class="flex flex-col items-center gap-2">
			<!-- Fast reset to 100% button -->
			<button
				type="button"
				title={strings.player.resetSpeed100}
				aria-label={strings.player.resetSpeed100}
				class="cursor-pointer font-mono text-xs tabular-nums transition-colors hover:text-primary"
				onclick={resetSpeed}
			>
				{speedPercent}%
			</button>

			<Gauge class="size-4 opacity-60" aria-hidden="true" />

			<Slider
				type="single"
				orientation="vertical"
				aria-label={strings.player.playbackSpeedAria}
				aria-valuetext={`${speedPercent}%`}
				class={className}
				max={200}
				min={25}
				step={5}
				bind:value={speedPercent}
				onValueChange={(e) => {
					handleSliderChange(e);
				}}
			/>

			<Gauge class="size-4 -scale-x-100 opacity-60" aria-hidden="true" />
		</div>
	</DropdownMenu.Content>
</DropdownMenu.Root>
