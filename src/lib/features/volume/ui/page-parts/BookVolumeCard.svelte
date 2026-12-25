<script lang="ts">
	import {
		BookOpen,
		Bookmark,
		Clapperboard,
		Clock,
		Heart,
		Image as ImageIcon
	} from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import { formatStatNumber, formatVolumeLabel } from '$lib/shared/lib/utils';
	import { Badge } from '$lib/shared/ui/badge';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import BookCardBase from './BookCardBase.svelte';
	import {
		computeVolumePopupPlacement,
		isVolumePopupPointer,
		volumeDurationLabel,
		volumeStatusLabel,
		type BookVolumesView,
		type VolumePopupPlacement,
		type VolumeStats
	} from './book-page';

	interface Props {
		volume: OfflineVolume;
		bookId: string;
		viewMode: BookVolumesView;
		index: number;
		stats?: VolumeStats | null;
		bookTitle?: string | null;
	}

	let { volume, bookId, viewMode, index, stats = null, bookTitle = null }: Props = $props();

	let previewPlacement = $state<VolumePopupPlacement | null>(null);

	const label = $derived(formatVolumeLabel(volume));
	const metrics = $derived(
		stats
			? [
					{ label: 'Глав', value: stats.chapterCount, icon: BookOpen, tone: 'text-primary' },
					{ label: 'Лайков', value: stats.likesCount, icon: Heart, tone: 'text-rose-400' },
					{
						label: 'Закладок',
						value: stats.bookmarksCount,
						icon: Bookmark,
						tone: 'text-warning-400'
					},
					{
						label: 'Иллюстраций',
						value: stats.illustrationsCount,
						icon: ImageIcon,
						tone: 'text-fuchsia-400'
					},
					{
						label: 'Моментов',
						value: stats.momentsCount,
						icon: Clapperboard,
						tone: 'text-teal-400'
					}
				]
			: []
	);
	const durationLabel = $derived(stats ? volumeDurationLabel(stats.durationSeconds) : null);
	const statusLabel = $derived(volumeStatusLabel(volume.status));

	function showPreview(event: PointerEvent): void {
		if (!stats || !isVolumePopupPointer(event.pointerType)) return;
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		previewPlacement = computeVolumePopupPlacement(
			target.getBoundingClientRect(),
			window.innerWidth,
			window.innerHeight
		);
	}

	function hidePreview(): void {
		if (previewPlacement !== null) previewPlacement = null;
	}

	$effect(() => {
		if (previewPlacement === null) return;
		const close = () => {
			previewPlacement = null;
		};
		window.addEventListener('scroll', close, { passive: true, capture: true });
		window.addEventListener('resize', close);
		return () => {
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
		};
	});
</script>

<BookCardBase
	href={resolve(`/books/${bookId}/${volume.id}`)}
	onpointerenter={showPreview}
	onpointerleave={hidePreview}
	onpointerdown={hidePreview}
	class={viewMode === 'grid' ? 'flex min-h-[18rem] flex-col' : 'flex flex-row'}
>
	<div
		class="{viewMode === 'grid'
			? 'aspect-3/4 w-full'
			: 'w-24 shrink-0 sm:w-32 lg:w-40'} relative overflow-hidden bg-muted"
	>
		{#if volume.coverUrl}
			<BlurhashImage
				src={volume.coverUrl}
				blurhash={volume.blurhash}
				alt={strings.books.coverAlt(volume.title)}
				width={300}
				height={400}
				class="absolute inset-0"
				imgClass="transition-transform duration-300 group-hover:scale-[1.02]"
				loading={index < 4 ? 'eager' : 'lazy'}
				fetchpriority={index < 4 ? 'high' : 'auto'}
			/>
		{:else}
			<div class="absolute inset-0 flex items-center justify-center bg-secondary/50">
				<span class="px-2 text-center text-xs font-medium text-secondary-foreground/50 sm:text-sm"
					>{strings.books.noCover}</span
				>
			</div>
		{/if}
		{#if label}
			<div
				class="absolute top-2 left-2 rounded-md bg-background/80 px-2 py-1 text-xs font-bold text-foreground shadow-sm backdrop-blur-md"
			>
				{label}
			</div>
		{/if}
		{#if volume.badgeLabel}
			<div
				class="absolute right-2 bottom-2 max-w-[calc(100%-1rem)] truncate rounded-md bg-background/85 px-2 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md"
			>
				{volume.badgeLabel}
			</div>
		{/if}
	</div>

	<div class="flex flex-1 flex-col justify-center p-3 sm:p-4">
		<h2
			class="{viewMode === 'grid'
				? 'text-sm sm:text-base'
				: 'text-lg sm:text-xl'} line-clamp-2 leading-tight font-bold"
		>
			{volume.title}
		</h2>
		{#if viewMode === 'list'}
			<p class="mt-2 line-clamp-2 text-sm text-muted-foreground sm:line-clamp-3">
				{volume.description || strings.books.noDescription}
			</p>
		{/if}
	</div>
</BookCardBase>

{#if previewPlacement && stats}
	<BookCardBase
		preview
		role="tooltip"
		aria-hidden="true"
		style={`left: ${previewPlacement.left}px; top: ${previewPlacement.top}px; width: ${previewPlacement.width}px`}
	>
		<div
			class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
		>
			<span>{label || strings.breadcrumbs.volume}</span>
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
	</BookCardBase>
{/if}
