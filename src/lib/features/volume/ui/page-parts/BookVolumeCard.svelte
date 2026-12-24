<script lang="ts">
	import { resolve } from '$app/paths';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import type { BookVolumesView } from './book-page';

	interface Props {
		volume: OfflineVolume;
		bookId: string;
		viewMode: BookVolumesView;
		index: number;
		onhover?: (event: PointerEvent) => void;
		onleave?: () => void;
		onpress?: () => void;
	}

	let { volume, bookId, viewMode, index, onhover, onleave, onpress }: Props = $props();
</script>

<a
	href={resolve(`/books/${bookId}/${volume.id}`)}
	onpointerenter={(event) => onhover?.(event)}
	onpointerleave={() => onleave?.()}
	onpointerdown={() => onpress?.()}
	class="group flex {viewMode === 'grid'
		? 'min-h-[18rem] flex-col'
		: 'flex-row'} overflow-hidden rounded-xl border border-border/60 bg-card/50 text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none md:rounded-2xl"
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
		{#if formatVolumeLabel(volume)}
			<div
				class="absolute top-2 left-2 rounded-md bg-background/80 px-2 py-1 text-xs font-bold text-foreground shadow-sm backdrop-blur-md"
			>
				{formatVolumeLabel(volume)}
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
</a>
