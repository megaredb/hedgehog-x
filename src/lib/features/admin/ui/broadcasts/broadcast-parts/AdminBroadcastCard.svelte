<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { browser } from '$app/environment';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { MessageCircle, Pencil, Radio } from '@lucide/svelte';
	import {
		broadcastElapsedSeconds,
		formatBroadcastDate,
		formatBroadcastDuration,
		type BroadcastListRow
	} from './admin-broadcasts';
	import { BROADCAST_SSR_TIME_ZONE } from './broadcast-form';
	import AdminBroadcastAudience from './AdminBroadcastAudience.svelte';
	import AdminBroadcastLiveProgress from './AdminBroadcastLiveProgress.svelte';
	import AdminBroadcastMetrics from './AdminBroadcastMetrics.svelte';
	import AdminBroadcastRowActions from './AdminBroadcastRowActions.svelte';
	import AdminBroadcastStatusBadge from './AdminBroadcastStatusBadge.svelte';

	let {
		row,
		onEdit,
		onDelete
	}: {
		row: BroadcastListRow;
		onEdit: (row: BroadcastListRow) => void;
		onDelete: (row: BroadcastListRow) => void;
	} = $props();

	const elapsed = $derived(broadcastElapsedSeconds(row, Date.now()));
	const timeZone = $derived(browser ? undefined : BROADCAST_SSR_TIME_ZONE);
</script>

<Card class="gap-0 p-4 transition hover:border-border">
	<div class="flex flex-col gap-4 xl:flex-row">
		<div class="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-muted xl:w-44">
			{#if row.coverUrl}
				<img src={row.coverUrl} alt={row.title} class="h-full w-full object-cover" loading="lazy" />
			{:else}
				<div class="flex h-full items-center justify-center">
					<Radio class="h-8 w-8 text-muted-foreground/50" />
				</div>
			{/if}
		</div>
		<div class="min-w-0 flex-1 space-y-3">
			<div class="flex flex-wrap items-start justify-between gap-2">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<h3 class="truncate text-sm font-semibold">{row.title}</h3>
						<AdminBroadcastStatusBadge kind={row.kind} />
						{#if row.cancelledAt}
							<Badge variant="outline">{strings.broadcasts.cancelledBroadcastBadge}</Badge>
						{/if}
						{#if row.itemCount > 0}
							<Badge variant="outline">
								{row.itemCount}
								{pluralRu(row.itemCount, ...strings.broadcasts.programChapterForms)}
							</Badge>
						{/if}
						{#if row.publishedAt}<Badge variant="secondary">Запись эфира</Badge>{/if}
						{#if row.hostUserId}
							<Badge variant="secondary">
								{adminStrings.broadcastsCommunityPrefix}{row.hostName ??
									adminStrings.broadcastsGuestFallback}
							</Badge>
						{/if}
						{#if row.chatEnabled}
							<Badge variant="outline" class="gap-1">
								<MessageCircle class="h-3 w-3" />
								{adminStrings.broadcastsChatBadge}
							</Badge>
						{/if}
					</div>
					{#if row.currentItem}
						<p class="mt-1 truncate text-xs text-muted-foreground">
							{row.currentItem.bookTitle} · {row.currentItem.volumeTitle} ·
							{row.currentItem.title}
						</p>
					{/if}
					{#if row.itemCount > 1}
						<div
							class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground"
						>
							{#each row.itemsPreview as item, index (item.id)}
								{#if index > 0}<span class="opacity-40">·</span>{/if}
								<span
									class={item.id === row.currentItem?.id ? 'font-semibold text-foreground' : ''}
								>
									{item.title}
								</span>
							{/each}
							{#if row.itemsHiddenCount > 0}
								<span class="opacity-70">
									{adminStrings.broadcastsItemsMore(row.itemsHiddenCount)}
								</span>
							{/if}
						</div>
					{/if}
					<p class="mt-1 text-[10px] text-muted-foreground">
						{adminStrings.broadcastsStartedAtPrefix}{formatBroadcastDate(
							row.scheduledStartAt,
							timeZone
						)}{#if row.endedAt}{adminStrings.broadcastsEndedAtPrefix}{formatBroadcastDate(
								row.endedAt,
								timeZone
							)}{/if} · {formatBroadcastDuration(row.durationSeconds)}
					</p>
				</div>
				<div class="flex shrink-0 items-center gap-1.5">
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="h-7 gap-1 px-2 text-[11px]"
						onclick={() => onEdit(row)}
					>
						<Pencil class="h-3 w-3" />
						{adminStrings.broadcastsEditBtn}
					</Button>
				</div>
			</div>

			{#if row.kind === 'live'}
				<AdminBroadcastLiveProgress {elapsed} durationSeconds={row.durationSeconds} />
			{/if}

			<AdminBroadcastMetrics {row} />
			<AdminBroadcastAudience {row} />
			<AdminBroadcastRowActions {row} onDelete={() => onDelete(row)} />
		</div>
	</div>
</Card>
