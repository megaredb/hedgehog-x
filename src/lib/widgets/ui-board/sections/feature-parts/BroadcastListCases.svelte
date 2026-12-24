<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import BroadcastListSection from '$lib/features/broadcasts/ui/list-parts/BroadcastListSection.svelte';
	import BroadcastPlaylistEditorRow from '$lib/features/broadcasts/ui/list-parts/BroadcastPlaylistEditorRow.svelte';
	import BroadcastsListEmpty from '$lib/features/broadcasts/ui/list-parts/BroadcastsListEmpty.svelte';
	import BroadcastsListHero from '$lib/features/broadcasts/ui/list-parts/BroadcastsListHero.svelte';
	import ChapterPickerDialogVolume from '$lib/features/broadcasts/ui/list-parts/ChapterPickerDialogVolume.svelte';
	import { resolveBroadcastPlaylist } from '$lib/entities/broadcast';
	import {
		buildChapterVersionIndex,
		buildVolumeInfoIndex
	} from '$lib/features/broadcasts/ui/list-parts/picker-library';
	import { demoLibrary, listPageData } from '../broadcast-parts/data';

	type CasePart =
		| 'hero'
		| 'section-live'
		| 'section-scheduled'
		| 'empty-search'
		| 'empty-all'
		| 'playlist-row'
		| 'volume-group';

	let { part }: { part: CasePart } = $props();

	const live = listPageData.broadcasts.filter((broadcast) => broadcast.kind === 'live');
	const scheduled = listPageData.broadcasts.filter((broadcast) => broadcast.kind === 'scheduled');
	const replay = listPageData.broadcasts.filter((broadcast) => broadcast.kind === 'published');

	const volume = demoLibrary[0].volumes[0];
	const volumeChapters = volume.chapters;
	const firstChapterId = volumeChapters[0].id;
	const demoRow = resolveBroadcastPlaylist(demoLibrary, [
		{ key: 'board-row', chapterId: firstChapterId, versionId: 'default' }
	])[0];
	const demoVersions = buildChapterVersionIndex(demoLibrary).get(firstChapterId) ?? [];
	const demoVolumeInfo = buildVolumeInfoIndex(demoLibrary).get(firstChapterId);

	const volumeSelected = new Set([volumeChapters[0].id, volumeChapters[1].id]);
	const volumeDisabled = new Set([volumeChapters[2].id]);
	const volumeProgress: Record<string, number> = { [volumeChapters[2].id]: 42 };

	function acceptToggle(): boolean {
		return true;
	}
</script>

{#if part === 'hero'}
	<BroadcastsListHero
		liveCount={live.length}
		scheduledCount={scheduled.length}
		replayCount={replay.length}
	/>
{:else if part === 'section-live'}
	<BroadcastListSection tone="live" title={strings.broadcasts.liveSectionTitle} broadcasts={live} />
{:else if part === 'section-scheduled'}
	<BroadcastListSection
		tone="scheduled"
		title={strings.broadcasts.scheduledSectionTitle}
		description={strings.broadcasts.scheduledSectionDesc}
		broadcasts={scheduled}
	/>
{:else if part === 'empty-search'}
	<BroadcastsListEmpty kind="search" />
{:else if part === 'empty-all'}
	<BroadcastsListEmpty kind="all" />
{:else if part === 'playlist-row'}
	{#if demoRow}
		<ol class="space-y-1.5" aria-label={strings.broadcasts.programListAria}>
			<BroadcastPlaylistEditorRow
				row={demoRow}
				index={0}
				total={volumeChapters.length}
				versions={demoVersions}
				volumeInfo={demoVolumeInfo}
				dragging={false}
				dragOver={false}
				onMove={() => {}}
				onRemove={() => {}}
				onVersionChange={() => {}}
				onDragStart={() => {}}
				onDragOver={() => {}}
				onDrop={() => {}}
				onDragEnd={() => {}}
			/>
		</ol>
	{/if}
{:else if part === 'volume-group'}
	<ChapterPickerDialogVolume
		{volume}
		chapters={volumeChapters}
		selectedSet={volumeSelected}
		disabledSet={volumeDisabled}
		chapterProgressById={volumeProgress}
		currentChapterId={volumeChapters[2].id}
		onToggleChapter={acceptToggle}
		onToggleVolume={acceptToggle}
	/>
{/if}
