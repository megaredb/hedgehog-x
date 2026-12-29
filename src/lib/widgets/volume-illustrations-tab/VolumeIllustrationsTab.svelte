<script lang="ts">
	import {
		db,
		type OfflineChapter,
		type OfflineIllustration,
		type OfflineProgress
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { audioStore } from '$lib/features/audio-player';
	import { SvelteSet } from 'svelte/reactivity';
	import { Image as ImageIcon } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import {
		IllustrationGroup,
		IllustrationModals,
		IllustrationSpoilerToggle,
		IllustrationsLoadingState,
		buildIllustrationGroups,
		isIllustrationSpoilerLocked,
		mergeChapterProgress,
		selectVersionTimings,
		type IllustrationTiming,
		type ServerChapterProgress
	} from '$lib/features/volume/ui/tab-parts';

	interface Props {
		volumeId: string;
		chapters?: OfflineChapter[];
		illustrations?: OfflineIllustration[];
		selectedVersionId?: string;
		canSubmitTimecodes?: boolean;
		timings?: IllustrationTiming[];
		serverProgress?: ServerChapterProgress[];
	}

	let {
		volumeId,
		chapters = [],
		illustrations = [],
		selectedVersionId = 'default',
		canSubmitTimecodes = false,
		timings = [],
		serverProgress = []
	}: Props = $props();

	const illustrationsQuery = useDexie(
		() => db.illustrations.where('volumeId').equals(volumeId).sortBy('sortOrder'),
		() => [] as OfflineIllustration[],
		() => [volumeId]
	);

	const effectiveIllustrations = $derived(
		illustrationsQuery.data.length > 0 ? illustrationsQuery.data : illustrations
	);

	const versionTimings = $derived(selectVersionTimings(timings, selectedVersionId));

	let selectedIllustration = $state<OfflineIllustration | null>(null);
	let isLightboxOpen = $state(false);
	let showAllIllustrations = $state(false);
	let proposeModalOpen = $state(false);
	let proposeIllustrationId = $state<string | null>(null);
	const revealedIds = new SvelteSet<string>();

	const progressQuery = useDexie(
		() => db.progress.toArray(),
		() => [] as OfflineProgress[],
		() => []
	);

	const progressByChapterId = $derived.by(() => {
		const track = audioStore.currentTrack;
		const current =
			track && !track.broadcastId
				? {
						chapterId: String(track.id ?? ''),
						progressSeconds: audioStore.currentTime,
						isPlaying: audioStore.isPlaying
					}
				: null;
		return mergeChapterProgress(serverProgress, progressQuery.data, current);
	});

	const illustrationGroups = $derived.by(() =>
		buildIllustrationGroups({
			illustrations: effectiveIllustrations,
			chapters,
			timings: versionTimings,
			progressByChapterId,
			showAll: showAllIllustrations,
			revealedIds
		})
	);

	function isLocked(item: OfflineIllustration): boolean {
		return isIllustrationSpoilerLocked(item.id, {
			timings: versionTimings,
			progressByChapterId,
			showAll: showAllIllustrations,
			revealedIds
		});
	}

	function handleToggleSpoilers(checked: boolean) {
		showAllIllustrations = checked;
		if (!checked) revealedIds.clear();
	}

	function openProposeTiming(event: MouseEvent, item: OfflineIllustration) {
		event.stopPropagation();
		proposeIllustrationId = item.id;
		proposeModalOpen = true;
	}

	function handleIllustrationClick(item: OfflineIllustration) {
		if (isLocked(item)) {
			revealedIds.add(item.id);
			return;
		}
		selectedIllustration = item;
		isLightboxOpen = true;
	}
</script>

<div class="py-2">
	{#if illustrationsQuery.isLoading && effectiveIllustrations.length === 0}
		<IllustrationsLoadingState />
	{:else if effectiveIllustrations.length === 0}
		<Empty>
			<EmptyMedia variant="icon"><ImageIcon class="h-7 w-7" aria-hidden="true" /></EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>{strings.volume.illustrationsEmptyTitle}</EmptyTitle>
				<EmptyDescription>{strings.volume.illustrationsEmptyDesc}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{:else}
		<IllustrationSpoilerToggle checked={showAllIllustrations} onChange={handleToggleSpoilers} />

		<div class="space-y-8">
			{#each illustrationGroups as group (group.key)}
				<IllustrationGroup
					{group}
					{canSubmitTimecodes}
					canProposeTimecode={canSubmitTimecodes && chapters.length > 0}
					onOpen={handleIllustrationClick}
					onProposeTimecode={openProposeTiming}
				/>
			{/each}
		</div>
	{/if}
</div>

<IllustrationModals
	{volumeId}
	{selectedVersionId}
	{chapters}
	illustrations={effectiveIllustrations}
	{selectedIllustration}
	bind:lightboxOpen={isLightboxOpen}
	{canSubmitTimecodes}
	bind:proposeModalOpen
	{proposeIllustrationId}
/>
