<script lang="ts">
	import { XCircle } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import DownloadVolumeList from './DownloadVolumeList.svelte';
	import type {
		DownloadChapterItem,
		DownloadGroup,
		DownloadReplayMarkers
	} from '../downloadGroups';

	interface Props {
		groups: DownloadGroup[];
		replay: DownloadReplayMarkers;
		onClearQueue: () => void;
		onCancelChapter: (item: DownloadChapterItem) => void;
		onCancelGroup: (group: DownloadGroup) => void;
	}

	let { groups, replay, onClearQueue, onCancelChapter, onCancelGroup }: Props = $props();
</script>

{#if groups.length > 0}
	<section class="mb-10" aria-labelledby="downloads-active-heading">
		<div class="mb-4 flex flex-wrap items-center justify-between gap-4">
			<h2 id="downloads-active-heading" class="text-xl font-semibold">
				{strings.downloads.activeQueueHeading}
			</h2>
			<Button variant="destructive" size="sm" class="gap-1.5" onclick={onClearQueue}>
				<XCircle class="h-4 w-4" aria-hidden="true" />
				{strings.downloads.clearQueueBtn}
			</Button>
		</div>

		<DownloadVolumeList variant="active" {groups} {replay} onRemoveChapter={onCancelChapter}>
			{#snippet footer(group)}
				<Button
					variant="destructive"
					size="sm"
					class="gap-1.5"
					onclick={() => onCancelGroup(group)}
				>
					<XCircle class="h-4 w-4" aria-hidden="true" />
					{strings.downloads.cancelVolumeBtn}
				</Button>
			{/snippet}
		</DownloadVolumeList>
	</section>
{/if}
