<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import { clipPercentFromClientX, clipPreviewSeconds } from './clip-view';

	interface Props {
		bars: number[];
		percent: number;
		elapsed: number;
		startSeconds: number;
		duration: number;
		onSeek: (ratio: number) => void;
	}

	let { bars, percent, elapsed, startSeconds, duration, onSeek }: Props = $props();

	let previewPercent = $state<number | null>(null);
	let isScrubbing = $state(false);

	const clipWindow = $derived({ startSeconds, endSeconds: startSeconds + duration });

	function percentFromClientX(clientX: number, el: HTMLElement): number {
		const rect = el.getBoundingClientRect();
		return clipPercentFromClientX(clientX, rect.left, rect.width);
	}

	function previewSeconds(value: number): number {
		return clipPreviewSeconds(clipWindow, value);
	}

	function beginScrub(event: PointerEvent) {
		const el = event.currentTarget as HTMLElement;
		event.preventDefault();
		isScrubbing = true;
		previewPercent = percentFromClientX(event.clientX, el);

		const move = (moveEvent: PointerEvent) => {
			previewPercent = percentFromClientX(moveEvent.clientX, el);
		};
		const finish = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', finish);
			window.removeEventListener('pointercancel', finish);
			const target = previewPercent;
			isScrubbing = false;
			previewPercent = null;
			if (target !== null) onSeek(target / 100);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', finish);
		window.addEventListener('pointercancel', finish);
	}

	function handleWaveformHover(event: PointerEvent) {
		if (isScrubbing) return;
		previewPercent = percentFromClientX(event.clientX, event.currentTarget as HTMLElement);
	}

	function handleWaveformLeave() {
		if (!isScrubbing) previewPercent = null;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowRight') {
			event.preventDefault();
			onSeek((elapsed + 5) / duration);
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			onSeek((elapsed - 5) / duration);
		}
	}
</script>

{#snippet waveformBarsList(filled: boolean)}
	{#each bars as height, index (index)}
		<span
			class="flex-1 rounded-full {filled ? 'bg-primary' : 'bg-muted-foreground/25'}"
			style="height: {Math.round(height * 100)}%;"
		></span>
	{/each}
{/snippet}

<div class="min-w-0 flex-1 space-y-1.5">
	<div
		role="slider"
		tabindex="0"
		aria-label={strings.clipPage.positionAria}
		aria-valuemin={0}
		aria-valuemax={duration}
		aria-valuenow={Math.round(elapsed)}
		class="relative flex h-12 w-full cursor-pointer touch-none items-center select-none"
		onpointerdown={beginScrub}
		onpointermove={handleWaveformHover}
		onpointerleave={handleWaveformLeave}
		onkeydown={handleKeydown}
	>
		<div class="flex h-full w-full items-center gap-[3px]">
			{@render waveformBarsList(false)}
		</div>
		<!-- Smooth fill: the whole progress layer is clipped, no block-by-block painting -->
		<div
			class="pointer-events-none absolute inset-0 transition-[clip-path] duration-200 ease-linear"
			style="clip-path: inset(0 {Math.max(0, 100 - percent)}% 0 0)"
		>
			<div class="flex h-full w-full items-center gap-[3px]">
				{@render waveformBarsList(true)}
			</div>
		</div>
		<!-- Seek preview while holding/dragging -->
		{#if previewPercent !== null}
			<div
				class="pointer-events-none absolute inset-0 z-10"
				style="clip-path: inset(0 {100 - previewPercent}% 0 0)"
			>
				<div class="flex h-full w-full items-center gap-[3px] opacity-40">
					{@render waveformBarsList(true)}
				</div>
			</div>
			<div
				class="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 rounded-full bg-foreground/80"
				style="left: {previewPercent}%"
			></div>
			<div
				class="pointer-events-none absolute -top-8 z-20 -translate-x-1/2 rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap text-foreground shadow-sm"
				style="left: clamp(22px, {previewPercent}%, calc(100% - 22px))"
			>
				{formatDuration(previewSeconds(previewPercent))}
			</div>
		{/if}
	</div>

	<div class="flex justify-between font-mono text-[11px] text-muted-foreground">
		<span>{formatDuration(elapsed)}</span>
		<span>{formatDuration(duration)}</span>
	</div>
</div>
