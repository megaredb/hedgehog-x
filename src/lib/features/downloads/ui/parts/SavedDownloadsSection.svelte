<script lang="ts">
	import { HardDriveDownload, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { strings } from '$lib/shared/constants';
	import DownloadVolumeList from './DownloadVolumeList.svelte';
	import type {
		DownloadChapterItem,
		DownloadGroup,
		DownloadReplayMarkers
	} from '../downloadGroups';

	interface Props {
		groups: DownloadGroup[];
		totalGroups: number;
		page?: number;
		pageSize?: number;
		replay: DownloadReplayMarkers;
		groupDeleteLabel: (group: DownloadGroup) => string;
		onDeleteChapter: (item: DownloadChapterItem) => void;
		onDeleteGroup: (group: DownloadGroup) => void;
		onDeleteAll: () => void;
	}

	let {
		groups,
		totalGroups,
		page = $bindable(1),
		pageSize = $bindable(5),
		replay,
		groupDeleteLabel,
		onDeleteChapter,
		onDeleteGroup,
		onDeleteAll
	}: Props = $props();
</script>

<section aria-labelledby="downloads-saved-heading" data-guide="downloads-saved">
	<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<h2 id="downloads-saved-heading" class="text-xl font-semibold">
			{strings.downloads.savedVolumesHeading}
		</h2>
		{#if totalGroups > 0}
			<Button variant="destructive" size="sm" class="gap-1.5" onclick={onDeleteAll}>
				<Trash2 class="h-4 w-4" aria-hidden="true" />
				{strings.downloads.deleteAllBtn}
			</Button>
		{/if}
	</div>

	{#if totalGroups === 0}
		<Empty>
			<EmptyMedia variant="icon">
				<HardDriveDownload class="h-7 w-7" aria-hidden="true" />
			</EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>{strings.downloads.noDownloadsTitle}</EmptyTitle>
				<EmptyDescription>
					{strings.downloads.noDownloadsDesc}
					<span class="mt-1 block text-xs text-muted-foreground">
						{strings.downloads.noDownloadsHint}
					</span>
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{:else}
		<DownloadVolumeList variant="downloaded" {groups} {replay} onRemoveChapter={onDeleteChapter}>
			{#snippet footer(group)}
				<Button
					variant="destructive"
					size="sm"
					class="gap-1.5"
					onclick={() => onDeleteGroup(group)}
				>
					<Trash2 class="h-4 w-4" aria-hidden="true" />
					{groupDeleteLabel(group)}
				</Button>
			{/snippet}
		</DownloadVolumeList>

		<PaginationBar totalItems={totalGroups} bind:page bind:pageSize />
	{/if}
</section>
