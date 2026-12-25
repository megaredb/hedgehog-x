<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Accordion from '$lib/shared/ui/accordion';
	import DownloadChapterRow from '../DownloadChapterRow.svelte';
	import DownloadVolumeGroup from '../DownloadVolumeGroup.svelte';
	import type {
		DownloadChapterItem,
		DownloadGroup,
		DownloadReplayMarkers
	} from '../downloadGroups';

	interface Props {
		variant: 'active' | 'downloaded';
		groups: DownloadGroup[];
		replay: DownloadReplayMarkers;
		onRemoveChapter: (item: DownloadChapterItem) => void;
		footer: Snippet<[DownloadGroup]>;
	}

	let { variant, groups, replay, onRemoveChapter, footer: renderFooter }: Props = $props();
</script>

<Accordion.Root
	type="multiple"
	class="w-full rounded-[1.25rem] border border-border/70 bg-card shadow-sm"
>
	{#each groups as group (group.volumeId + ':' + group.versionId)}
		<DownloadVolumeGroup
			volumeId={group.volumeId}
			versionId={group.versionId}
			volume={group.volume}
			book={group.book}
			itemCount={group.items.length}
			totalBytes={group.totalBytes}
			hasMultipleVersions={group.hasMultipleVersions}
			{variant}
		>
			{#snippet rows()}
				{#each group.items as item (item.download.chapterId)}
					<DownloadChapterRow
						volumeId={group.volumeId}
						bookId={group.book?.id ?? group.volume?.bookId}
						chapter={item.chapter}
						download={item.download}
						stats={item.stats}
						{variant}
						replayChapterIds={replay.replayChapterIds}
						replayChatChapterIds={replay.replayChatChapterIds}
						broadcastChatChapterIds={replay.broadcastChatChapterIds}
						onRemove={() => onRemoveChapter(item)}
					/>
				{/each}
			{/snippet}
			{#snippet footer()}
				{@render renderFooter(group)}
			{/snippet}
		</DownloadVolumeGroup>
	{/each}
</Accordion.Root>
