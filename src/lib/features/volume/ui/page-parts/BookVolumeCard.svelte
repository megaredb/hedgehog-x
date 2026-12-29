<script lang="ts">
	import { BookOpen, Bookmark, Clapperboard, Heart, Image as ImageIcon } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import BookCardBase from './BookCardBase.svelte';
	import BookItemHoverPreview from './BookItemHoverPreview.svelte';
	import {
		volumeStatusLabel,
		volumeDurationLabel,
		type BookVolumesView,
		type VolumeStats
	} from './book-page';
	import { createBookHoverPreviewController } from './book-hover-preview-controller.svelte';

	interface Props {
		volume: OfflineVolume;
		bookId: string;
		viewMode: BookVolumesView;
		index: number;
		stats?: VolumeStats | null;
		bookTitle?: string | null;
	}

	let { volume, bookId, viewMode, index, stats = null, bookTitle = null }: Props = $props();

	const hover = createBookHoverPreviewController<OfflineVolume>();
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
	const unpublished = $derived(volume.published === false);
</script>

<BookCardBase
	href={resolve(`/books/${bookId}/${volume.id}`)}
	onpointerenter={(event) => {
		if (stats) hover.showHover(event, volume);
	}}
	onpointerleave={hover.handlePointerLeave}
	onpointerdown={(event) => hover.beginPress(event, volume)}
	onpointermove={hover.movePress}
	onpointerup={hover.clearLongPress}
	onpointercancel={hover.clearLongPress}
	onclick={hover.handleClick}
	oncontextmenu={hover.handleContextMenu}
	data-unpublished={unpublished ? 'true' : undefined}
	class="{viewMode === 'grid' ? 'flex min-h-[18rem] flex-col' : 'flex flex-row'}{unpublished
		? ' opacity-60 grayscale'
		: ''}"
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
		{#if unpublished}
			<div
				class="absolute top-2 right-2 rounded-md bg-background/90 px-2 py-1 text-[10px] font-semibold text-muted-foreground shadow-sm backdrop-blur-md"
			>
				{strings.books.unpublishedBadge}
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

{#if hover.hovered && hover.placement && stats}
	<BookItemHoverPreview
		itemKey={hover.hovered.id}
		eyebrow={String(label || strings.breadcrumbs.volume)}
		details={[stats.startYear ? String(stats.startYear) : '', bookTitle ?? '']}
		title={hover.hovered.title}
		description={hover.hovered.description}
		{metrics}
		{durationLabel}
		{statusLabel}
		placement={hover.placement}
		onHoverEnter={hover.cancelHideHover}
		onHoverLeave={hover.scheduleHideHover}
	/>
{/if}

{#if hover.mobileItem && stats}
	<BookItemHoverPreview
		itemKey={hover.mobileItem.id}
		eyebrow={String(label || strings.breadcrumbs.volume)}
		details={[stats.startYear ? String(stats.startYear) : '', bookTitle ?? '']}
		title={hover.mobileItem.title}
		description={hover.mobileItem.description}
		{metrics}
		{durationLabel}
		{statusLabel}
		drawerOpen
		onDrawerClose={hover.closeMobilePreview}
	/>
{/if}
