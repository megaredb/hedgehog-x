<script lang="ts">
	import { BookOpen, CheckCircle2, Clock, HardDrive, Headphones, Heart } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { formatBytes, pluralRu } from '$lib/shared/lib/utils';
	import {
		formatLikeForms,
		formatLikeStat,
		formatListenTimeStat,
		formatTotalDuration
	} from './volumeHeaderModel';

	interface Props {
		chaptersCount: number;
		totalDurationSeconds: number;
		listenedPercent: number;
		statsLoaded: boolean;
		totalLikes: number;
		totalListenedSeconds: number;
		sizeBytes: number;
	}

	let {
		chaptersCount,
		totalDurationSeconds,
		listenedPercent,
		statsLoaded,
		totalLikes,
		totalListenedSeconds,
		sizeBytes
	}: Props = $props();

	let showFullLikes = $state(false);
	let showFullTime = $state(false);

	const chipClass =
		'flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs';
	const toggleClass = `${chipClass} min-h-11 transition hover:border-primary/40 sm:min-h-0`;

	const likesText = $derived(formatLikeStat(totalLikes, showFullLikes, statsLoaded));
	const likesForms = $derived(formatLikeForms(totalLikes, showFullLikes, statsLoaded));
	const likesTitle = $derived(
		showFullLikes ? strings.volume.showCompactTitle : strings.volume.showFullTitle
	);
	const timeText = $derived(formatListenTimeStat(totalListenedSeconds, showFullTime, statsLoaded));
	const timeTitle = $derived(
		strings.volume.totalListeningTimePrefix +
			(showFullTime
				? strings.volume.showCompactTitle.toLowerCase()
				: strings.volume.showFullTitle.toLowerCase()) +
			')'
	);
</script>

<div class="mt-4 grid grid-cols-2 gap-2 text-left sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
	<div class={chipClass}>
		<BookOpen class="h-3.5 w-3.5 shrink-0 text-primary" />
		<span class="font-semibold text-foreground">{chaptersCount}</span>
		<span class="text-muted-foreground">
			{pluralRu(chaptersCount, ...strings.books.chapterForms)}
		</span>
	</div>
	<div class={chipClass}>
		<Clock class="h-3.5 w-3.5 shrink-0 text-primary" />
		<span class="font-semibold text-foreground">{formatTotalDuration(totalDurationSeconds)}</span>
	</div>
	<div class={chipClass}>
		<CheckCircle2 class="h-3.5 w-3.5 shrink-0 text-success-500" />
		<span class="font-semibold text-foreground">{listenedPercent}%</span>
		<span class="text-muted-foreground">{strings.volume.listenedStatusLabel}</span>
	</div>
	<button
		type="button"
		class={toggleClass}
		onclick={() => (showFullLikes = !showFullLikes)}
		title={likesTitle}
		aria-pressed={showFullLikes}
	>
		<!-- Visible label must stay inside the accessible name (WCAG 2.5.3). -->
		<span class="sr-only">{strings.volume.totalLikesSr}</span>
		<Heart class="h-3.5 w-3.5 shrink-0 text-rose-500" />
		<span class="font-semibold text-foreground">{likesText}</span>
		<span class="text-muted-foreground">{likesForms}</span>
	</button>
	<button
		type="button"
		class={toggleClass}
		onclick={() => (showFullTime = !showFullTime)}
		title={timeTitle}
		aria-pressed={showFullTime}
	>
		<span class="sr-only">{strings.volume.totalListenedSr}</span>
		<Headphones class="h-3.5 w-3.5 shrink-0 text-primary" />
		<span class="font-semibold text-foreground">{timeText}</span>
		<span class="text-muted-foreground">{strings.volume.listenedByListenersLabel}</span>
	</button>
	{#if sizeBytes > 0}
		<div class={chipClass}>
			<HardDrive class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
			<span class="font-semibold text-foreground">{formatBytes(sizeBytes)}</span>
		</div>
	{/if}
</div>
