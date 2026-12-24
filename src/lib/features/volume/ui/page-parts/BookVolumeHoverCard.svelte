<script lang="ts">
	import {
		BookOpen,
		Bookmark,
		Clapperboard,
		Clock,
		Heart,
		Image as ImageIcon
	} from '@lucide/svelte';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import { formatStatNumber, formatVolumeLabel } from '$lib/shared/lib/utils';
	import { Badge } from '$lib/shared/ui/badge';
	import {
		volumeDurationLabel,
		volumeStatusLabel,
		type VolumePopupPlacement,
		type VolumeStats
	} from './book-page';

	interface Props {
		volume: OfflineVolume;
		stats: VolumeStats;
		bookTitle?: string | null;
		placement: VolumePopupPlacement;
	}

	let { volume, stats, bookTitle, placement }: Props = $props();

	const metrics = $derived([
		{ label: 'Глав', value: stats.chapterCount, icon: BookOpen, tone: 'text-primary' },
		{ label: 'Лайков', value: stats.likesCount, icon: Heart, tone: 'text-rose-400' },
		{ label: 'Закладок', value: stats.bookmarksCount, icon: Bookmark, tone: 'text-warning-400' },
		{
			label: 'Иллюстраций',
			value: stats.illustrationsCount,
			icon: ImageIcon,
			tone: 'text-fuchsia-400'
		},
		{ label: 'Моментов', value: stats.momentsCount, icon: Clapperboard, tone: 'text-teal-400' }
	]);

	const durationLabel = $derived(volumeDurationLabel(stats.durationSeconds));
	const statusLabel = $derived(volumeStatusLabel(volume.status));
</script>

<div
	class="pointer-events-none fixed z-[80] rounded-2xl border border-border/70 bg-popover p-4 text-left text-popover-foreground shadow-2xl ring-1 shadow-black/40 ring-white/5 sm:p-5"
	style="left: {placement.left}px; top: {placement.top}px; width: {placement.width}px"
	role="tooltip"
	aria-hidden="true"
>
	<div
		class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
	>
		<span>{formatVolumeLabel(volume) || strings.breadcrumbs.volume}</span>
		{#if stats.startYear}
			<span class="tracking-normal normal-case">· {stats.startYear}</span>
		{/if}
		{#if bookTitle}<span class="tracking-normal normal-case">· {bookTitle}</span>{/if}
	</div>
	<h2 class="mt-1.5 text-xl leading-tight font-bold tracking-tight">{volume.title}</h2>
	<div class="mt-4 flex flex-wrap gap-2 text-xs">
		{#each metrics as metric (metric.label)}
			{@const Icon = metric.icon}
			<Badge
				variant="secondary"
				class="h-auto gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground [&>svg]:size-3.5!"
			>
				<Icon class="h-3.5 w-3.5 {metric.tone}" />
				{metric.label}: {formatStatNumber(metric.value)}
			</Badge>
		{/each}
		{#if durationLabel}
			<Badge
				variant="secondary"
				class="h-auto gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground [&>svg]:size-3.5!"
			>
				<Clock class="h-3.5 w-3.5 text-info-400" />
				Длительность: {durationLabel}
			</Badge>
		{/if}
		{#if statusLabel}
			<Badge
				variant="outline"
				class="h-auto rounded-full border-border/70 px-2.5 py-1.5 font-medium text-muted-foreground"
			>
				{statusLabel}
			</Badge>
		{/if}
	</div>
	{#if volume.description}
		<p class="mt-3 line-clamp-5 text-sm leading-relaxed text-muted-foreground">
			{volume.description}
		</p>
	{/if}
</div>
