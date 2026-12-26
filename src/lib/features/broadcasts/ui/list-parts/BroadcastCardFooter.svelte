<script lang="ts">
	import { Play, ArrowRight } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastCardTone } from '../BroadcastCard.svelte';
	import type { BroadcastCardData } from './broadcast-card-types';

	interface Props {
		broadcast: Pick<BroadcastCardData, 'bookTitle' | 'volumeTitle' | 'chapterTitle'>;
		tone: BroadcastCardTone;
	}

	let { broadcast, tone }: Props = $props();
	const path = $derived(
		[broadcast.bookTitle, broadcast.volumeTitle, broadcast.chapterTitle].filter(Boolean).join(' · ')
	);
	const action = $derived(
		tone === 'replay'
			? strings.broadcasts.listenAction
			: tone === 'live'
				? strings.broadcasts.watchAction
				: strings.broadcasts.openAction
	);
</script>

<div class="mt-auto flex items-center justify-between gap-3 pt-3 text-xs text-muted-foreground">
	<span class="min-w-0 truncate">{path}</span>
	<span class="inline-flex shrink-0 items-center gap-1.5 font-semibold text-foreground">
		{#if tone === 'scheduled'}<ArrowRight class="h-3.5 w-3.5" />{:else}<Play
				class="h-3.5 w-3.5"
			/>{/if}
		{action}
	</span>
</div>
