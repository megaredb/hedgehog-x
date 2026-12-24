<script lang="ts">
	import { Gauge } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import * as DropdownMenu from '$lib/shared/ui/dropdown-menu';
	import * as Tooltip from '$lib/shared/ui/tooltip';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		applyVerticalWheelStep,
		createVerticalWheelState
	} from '$lib/widgets/audio-player/ui/player/audio-slider-wheel.js';
	import {
		SPEED_WHEEL_RANGE,
		SpeedPanel,
		playbackRateFromSpeedPercent,
		speedPercentFromRate
	} from '$lib/widgets/audio-player/ui/control-parts';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	let speedPercent = $derived(speedPercentFromRate(audioStore.playbackRate));

	const tooltipLabel = $derived(strings.player.speedTooltip(speedPercent));

	function handleSliderChange(v: number) {
		if (v === undefined) return;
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
		<SpeedPanel
			percent={speedPercent}
			onValueChange={handleSliderChange}
			onReset={resetSpeed}
			class={className}
		/>
	</DropdownMenu.Content>
</DropdownMenu.Root>
