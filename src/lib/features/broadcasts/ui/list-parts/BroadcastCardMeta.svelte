<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { broadcastItemLabel } from '$lib/entities/broadcast';
	import type { BroadcastCardTone } from '../BroadcastCard.svelte';
	import type { BroadcastCardData } from './broadcast-card-types';

	interface Props {
		broadcast: Pick<
			BroadcastCardData,
			| 'title'
			| 'hostUserId'
			| 'hostName'
			| 'versionId'
			| 'versionTitle'
			| 'chapterTitle'
			| 'bookTitle'
			| 'volumeTitle'
			| 'itemCount'
			| 'itemsPreview'
			| 'itemsHiddenCount'
			| 'currentItem'
			| 'description'
		>;
		tone: BroadcastCardTone;
	}

	let { broadcast, tone }: Props = $props();
</script>

<h3 class="line-clamp-2 text-sm leading-snug font-bold">{broadcast.title}</h3>
{#if broadcast.hostUserId}
	<span
		class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
	>
		{strings.broadcasts.communityHostBadge(
			broadcast.hostName ?? strings.broadcasts.guestHostFallback
		)}
	</span>
{:else}
	<span
		class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
	>
		{strings.broadcasts.officialBadge}
	</span>
{/if}
{#if broadcast.versionId !== 'default' && broadcast.versionTitle}
	<span
		class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
	>
		{strings.broadcasts.voiceVersionLabel(broadcast.versionTitle)}
	</span>
{/if}
{#if broadcast.chapterTitle}
	<div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
		<span class="min-w-0 truncate">
			{broadcast.bookTitle} · {broadcast.volumeTitle} · {broadcast.chapterTitle}
		</span>
		<span
			class="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap"
		>
			{broadcast.itemCount}
			{pluralRu(broadcast.itemCount, ...strings.broadcasts.programChapterForms)}
		</span>
	</div>
{/if}
{#if broadcast.itemCount > 1 && broadcast.itemsPreview.length > 0}
	<div class="mt-2 rounded-xl border border-border/50 bg-muted/25 px-2.5 py-2">
		<ol class="space-y-0.5 text-xs leading-relaxed text-muted-foreground">
			{#each broadcast.itemsPreview as item (item.id)}
				<li class="flex min-w-0 items-center gap-1.5">
					<span class="w-3 shrink-0 text-right tabular-nums opacity-60">
						{item.position + 1}.
					</span>
					<span
						class="truncate {item.id === broadcast.currentItem?.id
							? 'font-semibold text-foreground'
							: ''}"
						title={broadcastItemLabel(item)}
					>
						{item.title}
					</span>
				</li>
			{/each}
			{#if broadcast.itemsHiddenCount > 0}
				<li class="pl-4 text-xs font-medium text-muted-foreground/80">
					{strings.broadcasts.listItemsMore(broadcast.itemsHiddenCount)}
				</li>
			{/if}
		</ol>
	</div>
{/if}
{#if tone !== 'scheduled' && broadcast.description}
	<p class="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
		{broadcast.description}
	</p>
{/if}
