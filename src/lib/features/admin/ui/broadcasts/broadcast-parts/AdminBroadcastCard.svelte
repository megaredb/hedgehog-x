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
	import AdminBroadcastAudienceDialog from './AdminBroadcastAudienceDialog.svelte';
	import AdminBroadcastLiveProgress from './AdminBroadcastLiveProgress.svelte';
	import AdminBroadcastMetrics from './AdminBroadcastMetrics.svelte';
	import AdminBroadcastRowActions from './AdminBroadcastRowActions.svelte';
	import AdminBroadcastStatusBadge from './AdminBroadcastStatusBadge.svelte';

	let audienceOpen = $state(false);

	let {
		row,
		viewMode = 'list',
		onEdit,
		onDelete
	}: {
		row: BroadcastListRow;
		viewMode?: 'grid' | 'list';
		onEdit: (row: BroadcastListRow) => void;
		onDelete: (row: BroadcastListRow) => void;
	} = $props();

	const elapsed = $derived(broadcastElapsedSeconds(row, Date.now()));
	const timeZone = $derived(browser ? undefined : BROADCAST_SSR_TIME_ZONE);
	const currentLabel = $derived(
		row.currentItem
			? [row.currentItem.bookTitle, row.currentItem.volumeTitle, row.currentItem.title]
					.filter(Boolean)
					.join(' · ')
			: row.chapterTitle
	);
</script>

<Card class="gap-0 p-3 transition hover:border-border">
	<div class={viewMode === 'grid' ? 'flex flex-col gap-3' : 'flex gap-3 max-[620px]:flex-col'}>
		<div
			class={viewMode === 'grid'
				? 'h-32 w-full shrink-0 overflow-hidden rounded-lg bg-muted'
				: 'h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted max-[620px]:h-14 max-[620px]:w-14'}
		>
			{#if row.coverUrl}
				<img src={row.coverUrl} alt={row.title} class="h-full w-full object-cover" loading="lazy" />
			{:else}
				<div class="flex h-full items-center justify-center">
					<Radio class="h-6 w-6 text-muted-foreground/50" />
				</div>
			{/if}
		</div>
		<div class="min-w-0 flex-1 space-y-1.5">
			<div class="flex items-start justify-between gap-2">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-1.5">
						<h3 class="truncate text-sm font-semibold">{row.title}</h3>
						<AdminBroadcastStatusBadge kind={row.kind} />
						{#if row.cancelledAt}
							<Badge variant="outline">{strings.broadcasts.cancelledBroadcastBadge}</Badge>
						{/if}
					</div>
					{#if currentLabel}
						<p class="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{currentLabel}</p>
					{/if}
				</div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					class="h-7 shrink-0 gap-1 px-2 text-[11px] max-[620px]:h-8 max-[620px]:w-8 max-[620px]:justify-center max-[620px]:px-0"
					onclick={() => onEdit(row)}
				>
					<Pencil class="h-3 w-3" />
					<span class="max-[620px]:sr-only">{adminStrings.broadcastsEditBtn}</span>
				</Button>
			</div>

			<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
				<span class="font-medium text-foreground">
					{formatBroadcastDate(row.scheduledStartAt, timeZone)}
				</span>
				<span aria-hidden="true">·</span>
				<span>{formatBroadcastDuration(row.durationSeconds)}</span>
				{#if row.itemCount > 0}
					<span aria-hidden="true">·</span>
					<span
						>{row.itemCount}
						{pluralRu(row.itemCount, ...strings.broadcasts.programChapterForms)}</span
					>
				{/if}
				{#if row.hostUserId}
					<span aria-hidden="true">·</span>
					<span
						>{adminStrings.broadcastsCommunityPrefix}{row.hostName ??
							adminStrings.broadcastsGuestFallback}</span
					>
				{/if}
				{#if row.chatEnabled}
					<span class="inline-flex items-center gap-1" title={adminStrings.broadcastsChatBadge}>
						<MessageCircle class="h-3 w-3" aria-hidden="true" />
						<span class="sr-only">{adminStrings.broadcastsChatBadge}</span>
					</span>
				{/if}
				{#if row.publishedAt}
					<span aria-hidden="true">·</span>
					<span>{adminStrings.broadcastsStatusPublished}</span>
				{/if}
			</div>

			{#if row.kind === 'live'}
				<AdminBroadcastLiveProgress {elapsed} durationSeconds={row.durationSeconds} />
			{/if}

			<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
				<AdminBroadcastMetrics {row} onAudienceClick={() => (audienceOpen = true)} />
				<AdminBroadcastRowActions {row} onDelete={() => onDelete(row)} />
			</div>
		</div>
	</div>
</Card>

<AdminBroadcastAudienceDialog {row} bind:open={audienceOpen} />
