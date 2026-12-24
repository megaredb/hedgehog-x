<script lang="ts">
	import { Gauge } from '@lucide/svelte';
	import { Slider } from '$lib/shared/ui/slider';
	import { strings } from '$lib/shared/constants';
	import {
		SPEED_MAX_PERCENT,
		SPEED_MIN_PERCENT,
		SPEED_STEP_PERCENT,
		speedValueText
	} from './speed';

	interface Props {
		percent: number;
		onValueChange: (percent: number) => void;
		onReset: () => void;
		class?: string;
	}

	let { percent, onValueChange, onReset, class: className = '' }: Props = $props();
</script>

<div class="flex flex-col items-center gap-2">
	<!-- Fast reset to 100% button -->
	<button
		type="button"
		title={strings.player.resetSpeed100}
		aria-label={strings.player.resetSpeed100}
		class="cursor-pointer font-mono text-xs tabular-nums transition-colors hover:text-primary"
		onclick={onReset}
	>
		{speedValueText(percent)}
	</button>

	<Gauge class="size-4 opacity-60" aria-hidden="true" />

	<Slider
		type="single"
		orientation="vertical"
		aria-label={strings.player.playbackSpeedAria}
		aria-valuetext={speedValueText(percent)}
		class={className}
		max={SPEED_MAX_PERCENT}
		min={SPEED_MIN_PERCENT}
		step={SPEED_STEP_PERCENT}
		value={percent}
		{onValueChange}
	/>

	<Gauge class="size-4 -scale-x-100 opacity-60" aria-hidden="true" />
</div>
