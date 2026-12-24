<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { AdminChapterMoment } from '../types';
	import {
		studioProgressPercent,
		studioSeekFromPointer,
		timelineMarkerPercent
	} from './chapter-timeline';

	interface Props {
		duration: number;
		currentTime: number;
		moments: AdminChapterMoment[];
		onseek: (seconds: number) => void;
	}

	let { duration, currentTime, moments, onseek }: Props = $props();

	function handleBarClick(event: MouseEvent) {
		if (!duration) return;
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		onseek(studioSeekFromPointer(event.clientX, rect.left, rect.width, duration));
	}
</script>

<div class="space-y-1">
	<div
		role="slider"
		tabindex="0"
		aria-label="Позиция в главе"
		aria-valuemin={0}
		aria-valuemax={Math.max(1, Math.round(duration))}
		aria-valuenow={Math.round(currentTime)}
		class="relative h-5 w-full cursor-pointer rounded-full bg-muted/60"
		onclick={handleBarClick}
		onkeydown={(e) => {
			if (e.key === 'ArrowLeft') onseek(currentTime - 5);
			if (e.key === 'ArrowRight') onseek(currentTime + 5);
		}}
	>
		<div
			class="h-full rounded-full bg-primary/30 transition-[width]"
			style="width: {studioProgressPercent(currentTime, duration)}%"
		></div>
		{#each moments as m (m.id)}
			{@const left = timelineMarkerPercent(m.timestampSeconds, duration)}
			<button
				type="button"
				class="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow ring-1 ring-background transition hover:scale-125 {m.illustrationId
					? 'bg-violet-500'
					: 'bg-success-500'}"
				style="left: {left}%"
				title={`${m.title} (${formatDuration(m.timestampSeconds)})`}
				onclick={(e) => {
					e.stopPropagation();
					onseek(m.timestampSeconds);
				}}
			></button>
		{/each}
	</div>
	<div class="flex items-center justify-between text-[10px] text-muted-foreground">
		<span>Зелёные — моменты · Фиолетовые — иллюстрации</span>
		<span>{moments.length} в этой версии</span>
	</div>
</div>
