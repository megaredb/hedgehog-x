<script lang="ts">
	import { APP_NAME, strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import type { BroadcastCardTone } from '../BroadcastCard.svelte';
	import type { BroadcastCardData } from './broadcast-card-types';

	interface Props {
		broadcast: Pick<BroadcastCardData, 'title' | 'hostUserId' | 'hostName' | 'itemCount'>;
		tone: BroadcastCardTone;
	}

	let { broadcast }: Props = $props();
</script>

<h3 class="line-clamp-2 text-lg leading-[1.25] font-bold tracking-[-0.02em]">{broadcast.title}</h3>
<div class="mt-2 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
	{#if broadcast.hostUserId}
		<span class="rounded-full border border-border px-2 py-1">
			{strings.broadcasts.communityHostBadge(
				broadcast.hostName ?? strings.broadcasts.guestHostFallback
			)}
		</span>
	{:else}
		<span class="rounded-full border border-border px-2 py-1">{APP_NAME}</span>
	{/if}
	<span class="rounded-full border border-border px-2 py-1">
		{broadcast.itemCount}
		{pluralRu(broadcast.itemCount, ...strings.broadcasts.programChapterForms)}
	</span>
</div>
