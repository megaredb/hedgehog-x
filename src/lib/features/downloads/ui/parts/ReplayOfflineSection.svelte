<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Radio } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import BroadcastReplayOfflinePanel from '$lib/features/broadcasts/ui/BroadcastReplayOfflinePanel.svelte';
	import { strings } from '$lib/shared/constants';
	import type { OfflineDownload } from '$lib/features/offline-db';
	import type { BroadcastReplayOfflineUi } from '../../model/replayOfflineUi';

	interface ReplayOfflineItem {
		download: OfflineDownload;
		offline: BroadcastReplayOfflineUi;
	}

	interface Props {
		items: ReplayOfflineItem[];
	}

	let { items }: Props = $props();
</script>

{#if items.length > 0}
	<section class="mb-10" aria-labelledby="downloads-replay-offline-heading">
		<div class="mb-4 flex items-center gap-2">
			<Radio class="h-5 w-5 text-primary" aria-hidden="true" />
			<h2 id="downloads-replay-offline-heading" class="text-xl font-semibold">
				{strings.broadcasts.replayOfflineHeading}
			</h2>
		</div>
		<div class="grid gap-3">
			{#each items as item (item.download.chapterId)}
				<Card class="gap-0 p-3">
					<a
						href={resolve('/broadcasts/[id]', { id: item.download.broadcastId ?? '' })}
						class="inline-block max-w-full truncate text-base font-semibold text-foreground hover:text-primary hover:underline"
					>
						{item.download.title ?? strings.broadcasts.replayOfflineHeading}
					</a>
					<BroadcastReplayOfflinePanel kind="published" offline={item.offline} />
				</Card>
			{/each}
		</div>
	</section>
{/if}
