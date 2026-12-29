<script lang="ts">
	import type { OfflineVolume } from '$lib/features/offline-db';
	import BookVolumeCard from './BookVolumeCard.svelte';
	import type { BookVolumesView, VolumeStats } from './book-page';

	interface Props {
		volumes: readonly OfflineVolume[];
		bookId: string;
		viewMode: BookVolumesView;
		bookTitle?: string | null;
		volumeStats: Record<string, VolumeStats>;
	}

	let { volumes, bookId, viewMode, bookTitle, volumeStats }: Props = $props();
</script>

<div
	id="volumes"
	class={viewMode === 'grid'
		? 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-6 lg:grid-cols-5'
		: 'flex flex-col gap-4'}
>
	{#each volumes as volume, index (volume.id)}
		<BookVolumeCard
			{volume}
			{bookId}
			{viewMode}
			{index}
			stats={volumeStats[volume.id] ?? null}
			{bookTitle}
		/>
	{/each}
</div>
