<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import * as Tooltip from '$lib/shared/ui/tooltip';
	import { Activity, Eye, Heart, Image as ImageIcon, MessageCircle, Users } from '@lucide/svelte';
	import type { BroadcastListRow } from './admin-broadcasts';

	let {
		row,
		onAudienceClick = undefined
	}: { row: BroadcastListRow; onAudienceClick?: () => void } = $props();
</script>

<div class="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-muted-foreground">
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<button
					type="button"
					class="inline-flex cursor-pointer items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					aria-label={row.kind === 'live'
						? adminStrings.broadcastsListeningNow
						: adminStrings.broadcastsUniqueViewers}
					{...props}
					onclick={onAudienceClick}
				>
					{#if row.kind === 'live'}
						<Activity class="h-3.5 w-3.5" aria-hidden="true" />
					{:else}
						<Users class="h-3.5 w-3.5" aria-hidden="true" />
					{/if}
					<span class="font-semibold text-foreground tabular-nums">
						{row.kind === 'live' ? row.listeners : row.uniqueViewers}
					</span>
				</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4}>
			{row.kind === 'live'
				? adminStrings.broadcastsListeningNow
				: adminStrings.broadcastsUniqueViewers}
		</Tooltip.Content>
	</Tooltip.Root>

	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					{...props}
				>
					<Eye class="h-3.5 w-3.5" aria-hidden="true" />
					<span class="font-semibold text-foreground tabular-nums">{row.views}</span>
				</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4}>{adminStrings.broadcastsViewsLabel}</Tooltip.Content>
	</Tooltip.Root>

	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					{...props}
				>
					<MessageCircle class="h-3.5 w-3.5" aria-hidden="true" />
					<span class="font-semibold text-foreground tabular-nums">{row.messageCount}</span>
				</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4}>{adminStrings.broadcastsMessagesLabel}</Tooltip.Content>
	</Tooltip.Root>

	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					{...props}
				>
					<Heart class="h-3.5 w-3.5" aria-hidden="true" />
					<span class="font-semibold text-foreground tabular-nums">{row.reactionCount}</span>
				</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4}>{adminStrings.broadcastsReactionsLabel}</Tooltip.Content>
	</Tooltip.Root>

	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					{...props}
				>
					<ImageIcon class="h-3.5 w-3.5" aria-hidden="true" />
					<span class="font-semibold text-foreground tabular-nums">{row.illustrationCount}</span>
				</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4}>{adminStrings.broadcastsIllustrationsLabel}</Tooltip.Content>
	</Tooltip.Root>
</div>
