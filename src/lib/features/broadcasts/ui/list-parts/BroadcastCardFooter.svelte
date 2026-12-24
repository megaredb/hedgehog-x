<script lang="ts">
	import { browser } from '$app/environment';
	import { ArrowRight, CalendarDays, Users } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastCardTone } from '../BroadcastCard.svelte';
	import type { BroadcastCardData } from './broadcast-card-types';
	import {
		BROADCAST_SSR_TIME_ZONE,
		formatBroadcastDate,
		formatBroadcastDuration
	} from './broadcast-format';

	interface Props {
		broadcast: Pick<
			BroadcastCardData,
			'listeners' | 'durationSeconds' | 'scheduledStartAt' | 'endedAt' | 'publishedAt'
		>;
		tone: BroadcastCardTone;
	}

	let { broadcast, tone }: Props = $props();
	const timeZone = $derived(browser ? undefined : BROADCAST_SSR_TIME_ZONE);
	const ctaClass = $derived(
		tone === 'live'
			? 'text-red-500'
			: tone === 'scheduled'
				? 'text-warning-600 dark:text-warning-400'
				: 'text-primary'
	);
</script>

<div class="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted-foreground">
	{#if tone === 'live'}
		<span>{formatBroadcastDuration(broadcast.durationSeconds)}</span>
	{:else if tone === 'scheduled'}
		<span class="inline-flex items-center gap-1"
			><Users class="h-3 w-3" />
			{strings.broadcasts.listenersOnPage(broadcast.listeners)}</span
		>
	{:else}
		<span class="inline-flex items-center gap-1"
			><CalendarDays class="h-3 w-3" />
			{formatBroadcastDate(
				broadcast.publishedAt ?? broadcast.endedAt ?? broadcast.scheduledStartAt,
				timeZone
			)}</span
		>
	{/if}
	<span
		class="inline-flex items-center gap-1 font-semibold {ctaClass} opacity-0 transition group-hover:opacity-100"
		>{tone === 'replay' ? strings.broadcasts.watchAction : strings.broadcasts.openAction}
		<ArrowRight class="h-3 w-3" /></span
	>
</div>
