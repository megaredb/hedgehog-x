<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Activity, Eye, Heart, Image as ImageIcon, MessageCircle, Users } from '@lucide/svelte';
	import type { BroadcastListRow } from './admin-broadcasts';

	let { row }: { row: BroadcastListRow } = $props();
</script>

<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
	<div class="rounded-lg bg-muted/40 p-2">
		<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
			{#if row.kind === 'live'}
				<Activity class="h-3 w-3" />
				{adminStrings.broadcastsListeningNow}
			{:else}
				<Users class="h-3 w-3" />
				{adminStrings.broadcastsUniqueViewers}
			{/if}
		</p>
		<p class="text-sm font-bold">
			{row.kind === 'live' ? row.listeners : row.uniqueViewers}
		</p>
	</div>
	<div class="rounded-lg bg-muted/40 p-2">
		<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
			<Eye class="h-3 w-3" />
			{adminStrings.broadcastsViewsLabel}
		</p>
		<p class="text-sm font-bold">{row.views}</p>
	</div>
	<div class="rounded-lg bg-muted/40 p-2">
		<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
			<MessageCircle class="h-3 w-3" />
			{adminStrings.broadcastsMessagesLabel}
		</p>
		<p class="text-sm font-bold">{row.messageCount}</p>
	</div>
	<div class="rounded-lg bg-muted/40 p-2">
		<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
			<Heart class="h-3 w-3" />
			{adminStrings.broadcastsReactionsLabel}
		</p>
		<p class="text-sm font-bold">{row.reactionCount}</p>
	</div>
	<div class="rounded-lg bg-muted/40 p-2">
		<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
			<ImageIcon class="h-3 w-3" />
			{adminStrings.broadcastsIllustrationsLabel}
		</p>
		<p class="text-sm font-bold">{row.illustrationCount}</p>
	</div>
</div>
