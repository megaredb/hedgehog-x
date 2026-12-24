<script lang="ts">
	import { onMount } from 'svelte';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import BookVolumeCard from './BookVolumeCard.svelte';
	import BookVolumeHoverCard from './BookVolumeHoverCard.svelte';
	import {
		computeVolumePopupPlacement,
		isVolumePopupPointer,
		type BookVolumesView,
		type VolumePopupPlacement,
		type VolumeStats
	} from './book-page';

	interface Props {
		volumes: readonly OfflineVolume[];
		bookId: string;
		viewMode: BookVolumesView;
		bookTitle?: string | null;
		volumeStats: Record<string, VolumeStats>;
	}

	let { volumes, bookId, viewMode, bookTitle, volumeStats }: Props = $props();

	let hoveredVolumeId = $state<string | null>(null);
	let volumePopupStyle = $state<VolumePopupPlacement | null>(null);
	const hoveredVolume = $derived(
		hoveredVolumeId ? (volumes.find((volume) => volume.id === hoveredVolumeId) ?? null) : null
	);
	const hoveredVolumeStats = $derived(
		hoveredVolume ? (volumeStats[hoveredVolume.id] ?? null) : null
	);

	function hideVolumePopup() {
		if (hoveredVolumeId !== null) hoveredVolumeId = null;
		if (volumePopupStyle !== null) volumePopupStyle = null;
	}

	function showVolumePopup(event: PointerEvent, volume: OfflineVolume) {
		if (!isVolumePopupPointer(event.pointerType)) return;
		const target = event.currentTarget as HTMLElement | null;
		if (!target) return;
		const rect = target.getBoundingClientRect();
		const placement = computeVolumePopupPlacement(rect, window.innerWidth, window.innerHeight);
		hoveredVolumeId = volume.id;
		volumePopupStyle = placement;
	}

	onMount(() => {
		const onViewportChange = () => {
			if (hoveredVolumeId !== null) hideVolumePopup();
		};
		window.addEventListener('scroll', onViewportChange, { passive: true, capture: true });
		window.addEventListener('resize', onViewportChange);
		return () => {
			window.removeEventListener('scroll', onViewportChange, true);
			window.removeEventListener('resize', onViewportChange);
		};
	});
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
			onhover={(event) => showVolumePopup(event, volume)}
			onleave={hideVolumePopup}
			onpress={hideVolumePopup}
		/>
	{/each}
</div>

{#if hoveredVolume && hoveredVolumeStats && volumePopupStyle}
	<BookVolumeHoverCard
		volume={hoveredVolume}
		stats={hoveredVolumeStats}
		{bookTitle}
		placement={volumePopupStyle}
	/>
{/if}
