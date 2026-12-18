<script lang="ts">
	import { FastForward } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { htmlAudio } from '$lib/html-audio.js';
	import { cn } from '$lib/utils.js';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/components/ui/button';
	import { strings } from '$lib/constants/strings';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		onclick?: (e: MouseEvent) => void;
		[key: string]: unknown;
	}

	let { class: className = '', size = 'icon', variant = 'ghost', ...rest }: Props = $props();

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));
	const isDisabled = $derived.by(() => {
		if (!audioStore.currentTrack || isLiveStream) return true;
		return audioStore.duration > 0 && audioStore.currentTime >= audioStore.duration;
	});
	const tooltipLabel = $derived(
		isLiveStream ? strings.player.unavailableInLive : strings.player.fastForward
	);

	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let holdRate: number | null = null;
	let holdWasPlaying = false;
	let ignoreClickUntil = 0;

	function startHold() {
		if (isDisabled || isLiveStream || holdTimer !== null) return;
		holdTimer = setTimeout(() => {
			holdTimer = null;
			if (!audioStore.currentTrack || isLiveStream) return;
			holdRate = audioStore.playbackRate;
			holdWasPlaying = audioStore.isPlaying;
			audioStore.setPlaybackRate(2);
			if (!holdWasPlaying) audioStore.play();
			ignoreClickUntil = Date.now() + 800;
		}, 280);
	}

	function endHold() {
		if (holdTimer !== null) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
		if (holdRate !== null) {
			audioStore.setPlaybackRate(holdRate);
			holdRate = null;
			if (!holdWasPlaying && audioStore.isPlaying) audioStore.pause();
			ignoreClickUntil = Date.now() + 500;
		}
	}

	function handleClick() {
		if (Date.now() < ignoreClickUntil) return;
		if (!isLiveStream) {
			audioStore.seek(
				Math.min(audioStore.currentTime + (audioStore.seekStep || 10), audioStore.duration)
			);
		}
	}

	$effect(() => () => endHold());
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				class={cn(className)}
				data-slot="audio-fast-forward-button"
				aria-label={tooltipLabel}
				disabled={isDisabled}
				{size}
				{variant}
				{...rest}
				{...props}
				onclick={(e) => {
					(props as { onclick?: (e: MouseEvent) => void }).onclick?.(e);
					handleClick();
				}}
				onpointerdown={startHold}
				onpointerup={endHold}
				onpointercancel={endHold}
				onpointerleave={endHold}
				oncontextmenu={(e) => e.preventDefault()}
			>
				<FastForward fill="currentColor" />
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>{tooltipLabel}</Tooltip.Content>
</Tooltip.Root>
