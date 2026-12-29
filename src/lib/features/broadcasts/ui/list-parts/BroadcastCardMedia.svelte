<script lang="ts">
	import { browser } from '$app/environment';
	import { CalendarDays, Play, Users } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import BroadcastCover from '../BroadcastCover.svelte';
	import type { BroadcastCardTone } from '../BroadcastCard.svelte';
	import type { BroadcastCardData } from './broadcast-card-types';
	import {
		BROADCAST_SSR_TIME_ZONE,
		formatBroadcastDateTime,
		formatBroadcastDuration
	} from './broadcast-format';

	interface Props {
		broadcast: Pick<
			BroadcastCardData,
			'coverUrl' | 'title' | 'listeners' | 'scheduledStartAt' | 'durationSeconds' | 'hostUserId'
		>;
		tone: BroadcastCardTone;
	}

	let { broadcast, tone }: Props = $props();
	const timeZone = $derived(browser ? undefined : BROADCAST_SSR_TIME_ZONE);
</script>

<div class="relative aspect-[16/8.5] overflow-hidden bg-card">
	<div class="absolute inset-0 [&_svg]:h-[74px] [&_svg]:w-[74px]">
		<BroadcastCover src={broadcast.coverUrl} alt={broadcast.title} {tone} />
	</div>
	<div class="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"></div>
	{#if tone === 'live'}
		<span
			class="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold tracking-wide text-white uppercase shadow-lg"
		>
			<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-white"></span>
			Live
		</span>
		<span
			class="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-1 text-xs font-semibold text-white backdrop-blur-md"
		>
			<Users class="h-3 w-3" />
			{broadcast.listeners}
		</span>
	{:else if tone === 'scheduled'}
		<span
			class="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-warning-500 px-2.5 py-1 text-xs font-bold tracking-wide text-warning-950 uppercase shadow-lg"
		>
			<CalendarDays class="h-3 w-3" />
			{strings.broadcasts.soonBadge}
		</span>
		<span
			class="absolute right-3 bottom-3 rounded-full bg-black/65 px-2 py-1 text-xs font-semibold text-white backdrop-blur-md"
			>{formatBroadcastDateTime(broadcast.scheduledStartAt, timeZone)}</span
		>
	{:else}
		<span
			class="absolute top-3 left-3 inline-flex items-center rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-extrabold tracking-[0.04em] text-white uppercase backdrop-blur-md"
		>
			{broadcast.hostUserId
				? strings.broadcasts.statusReplayShort
				: strings.broadcasts.officialReplayBadge}
		</span>
		<span
			class="absolute right-3 bottom-3 rounded-full bg-black/65 px-2 py-1 text-xs font-semibold text-white backdrop-blur-md"
			>{formatBroadcastDuration(broadcast.durationSeconds)}</span
		>
		<span
			class="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100"
		>
			<span
				class="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-black shadow-xl"
			>
				<Play class="ml-0.5 h-5 w-5 fill-current" />
			</span>
		</span>
	{/if}
</div>
