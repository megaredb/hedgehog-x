<script lang="ts">
	import { resolve } from '$app/paths';
	import BroadcastOwnerActions from '$lib/features/broadcasts/ui/BroadcastOwnerActions.svelte';
	import type { BroadcastListItemSnapshot } from '$lib/entities/broadcast';
	import BroadcastCardMedia from './list-parts/BroadcastCardMedia.svelte';
	import BroadcastCardMeta from './list-parts/BroadcastCardMeta.svelte';
	import BroadcastCardFooter from './list-parts/BroadcastCardFooter.svelte';

	export type BroadcastCardTone = 'live' | 'scheduled' | 'replay';

	interface Props {
		broadcast: {
			id: string;
			title: string;
			description: string | null;
			coverUrl: string | null;
			scheduledStartAt: Date | string;
			startedAt: Date | string | null;
			endedAt: Date | string | null;
			cancelledAt?: Date | string | null;
			publishedAt: Date | string | null;
			versionId: string;
			versionTitle: string | null;
			hostUserId: string | null;
			hostName: string | null;
			listeners: number;
			durationSeconds: number;
			itemCount: number;
			itemsPreview: BroadcastListItemSnapshot[];
			itemsHiddenCount: number;
			currentItem: BroadcastListItemSnapshot | null;
			chapterTitle: string;
			volumeTitle: string;
			bookTitle: string;
		};
		tone: BroadcastCardTone;
		/** Owner-only start/edit/end/delete actions, shown in the "mine" scope. */
		showOwnerActions?: boolean;
	}

	let { broadcast, tone, showOwnerActions = false }: Props = $props();

	const cardClass = $derived(
		tone === 'live'
			? 'group flex flex-1 flex-col overflow-hidden rounded-2xl border border-red-500/30 bg-card transition duration-300 hover:-translate-y-1 hover:border-red-500/60 hover:shadow-xl'
			: tone === 'scheduled'
				? 'group flex flex-1 flex-col overflow-hidden rounded-2xl border border-warning-500/30 bg-card transition duration-300 hover:-translate-y-1 hover:border-warning-500/60 hover:shadow-xl'
				: 'group flex flex-1 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl'
	);
</script>

<div class="flex h-full min-w-0 flex-col gap-2">
	<a href={resolve('/broadcasts/[id]', { id: broadcast.id })} class={cardClass}>
		<BroadcastCardMedia {broadcast} {tone} />
		<div class="flex flex-1 flex-col p-4">
			<BroadcastCardMeta {broadcast} {tone} />
			<BroadcastCardFooter {broadcast} {tone} />
		</div>
	</a>
	{#if showOwnerActions}
		<BroadcastOwnerActions {broadcast} />
	{/if}
</div>
