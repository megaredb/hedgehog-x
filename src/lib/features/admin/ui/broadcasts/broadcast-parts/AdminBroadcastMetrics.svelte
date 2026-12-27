<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Activity, Eye, Heart, Image as ImageIcon, MessageCircle, Users } from '@lucide/svelte';
	import type { BroadcastListRow } from './admin-broadcasts';

	let { row }: { row: BroadcastListRow } = $props();
</script>

<div class="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-muted-foreground">
	<span
		class="inline-flex items-center gap-1"
		title={row.kind === 'live'
			? adminStrings.broadcastsListeningNow
			: adminStrings.broadcastsUniqueViewers}
	>
		{#if row.kind === 'live'}
			<Activity class="h-3.5 w-3.5" aria-hidden="true" />
		{:else}
			<Users class="h-3.5 w-3.5" aria-hidden="true" />
		{/if}
		<span class="font-semibold text-foreground tabular-nums">
			{row.kind === 'live' ? row.listeners : row.uniqueViewers}
		</span>
		<span class="sr-only">
			{row.kind === 'live'
				? adminStrings.broadcastsListeningNow
				: adminStrings.broadcastsUniqueViewers}
		</span>
	</span>
	<span class="inline-flex items-center gap-1" title={adminStrings.broadcastsViewsLabel}>
		<Eye class="h-3.5 w-3.5" aria-hidden="true" />
		<span class="font-semibold text-foreground tabular-nums">{row.views}</span>
		<span class="sr-only">{adminStrings.broadcastsViewsLabel}</span>
	</span>
	<span class="inline-flex items-center gap-1" title={adminStrings.broadcastsMessagesLabel}>
		<MessageCircle class="h-3.5 w-3.5" aria-hidden="true" />
		<span class="font-semibold text-foreground tabular-nums">{row.messageCount}</span>
		<span class="sr-only">{adminStrings.broadcastsMessagesLabel}</span>
	</span>
	<span class="inline-flex items-center gap-1" title={adminStrings.broadcastsReactionsLabel}>
		<Heart class="h-3.5 w-3.5" aria-hidden="true" />
		<span class="font-semibold text-foreground tabular-nums">{row.reactionCount}</span>
		<span class="sr-only">{adminStrings.broadcastsReactionsLabel}</span>
	</span>
	<span class="inline-flex items-center gap-1" title={adminStrings.broadcastsIllustrationsLabel}>
		<ImageIcon class="h-3.5 w-3.5" aria-hidden="true" />
		<span class="font-semibold text-foreground tabular-nums">{row.illustrationCount}</span>
		<span class="sr-only">{adminStrings.broadcastsIllustrationsLabel}</span>
	</span>
</div>
