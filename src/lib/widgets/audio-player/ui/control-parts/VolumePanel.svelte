<script lang="ts">
	import { Volume2, VolumeX } from '@lucide/svelte';
	import { cn } from '$lib/shared/lib/cn';
	import { Slider } from '$lib/shared/ui/slider';
	import { strings } from '$lib/shared/constants';
	import { volumeAriaLabel, volumeValueText } from './volume';

	interface Props {
		percent: number;
		muted: boolean;
		onValueChange: (percent: number) => void;
		onToggleMute: () => void;
		/** Panel element id referenced by the trigger's aria-controls. */
		id?: string;
	}

	let { percent, muted, onValueChange, onToggleMute, id = 'audio-volume-panel' }: Props = $props();
</script>

<div
	{id}
	class="flex flex-col items-center gap-2 rounded-xl border border-border/60 bg-popover p-2 text-popover-foreground shadow-lg"
>
	<button
		type="button"
		aria-label={volumeAriaLabel(muted)}
		class={cn('size-4 shrink-0 cursor-pointer', muted ? 'opacity-40' : 'opacity-60')}
		onclick={onToggleMute}
	>
		<VolumeX class="size-4" />
	</button>

	<Slider
		type="single"
		orientation="vertical"
		aria-label={strings.player.volume}
		aria-valuetext={volumeValueText(percent)}
		class="h-24"
		max={100}
		min={0}
		value={percent}
		{onValueChange}
	/>

	<Volume2 aria-hidden="true" class="size-4 shrink-0 opacity-60" />
	<span class="font-mono text-xs tabular-nums">{volumeValueText(percent)}</span>
</div>
