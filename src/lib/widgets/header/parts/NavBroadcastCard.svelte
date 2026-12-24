<script lang="ts">
	import { ArrowUpRight, CalendarClock, Radio } from '@lucide/svelte';
	import LiveBars from '$lib/features/broadcasts/ui/LiveBars.svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import MarqueeText from '$lib/shared/ui/MarqueeText.svelte';
	import { strings } from '$lib/shared/constants';
	import BroadcastParticipants from './BroadcastParticipants.svelte';
	import type { BroadcastInfo } from './types';

	let {
		broadcast,
		kind,
		compact = false,
		href,
		scheduledAtLabel = '',
		onLinkClick
	}: {
		broadcast: BroadcastInfo;
		kind: 'live' | 'scheduled';
		compact?: boolean;
		href: string;
		scheduledAtLabel?: string;
		onLinkClick: () => void;
	} = $props();

	const live = $derived(kind === 'live');
	const host = $derived(broadcast.hostName ?? strings.common.appName);
	const compactTitle = $derived(
		live
			? strings.nav.livePrefix +
					broadcast.title +
					(broadcast.hostName ? ' · ' + broadcast.hostName : '')
			: strings.nav.scheduledPrefix +
					broadcast.title +
					(broadcast.hostName ? ' · ' + broadcast.hostName : '')
	);
	const compactAriaLabel = $derived(
		live
			? strings.nav.liveAriaPrefix +
					broadcast.title +
					(broadcast.hostName ? strings.nav.hostSuffix(broadcast.hostName) : '')
			: strings.nav.scheduledAriaPrefix +
					broadcast.title +
					(broadcast.hostName ? strings.nav.hostSuffix(broadcast.hostName) : '')
	);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#if compact}
	<a
		{href}
		onclick={onLinkClick}
		title={compactTitle}
		aria-label={compactAriaLabel}
		class={live
			? 'relative mx-auto mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#b94a48] text-white shadow-sm transition hover:brightness-110'
			: 'mx-auto mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-warning-500/30 bg-warning-500/10 text-warning-600 transition hover:bg-warning-500/20 dark:text-warning-300'}
	>
		{#if live}
			<Radio class="h-4.5 w-4.5" />
			<span class="absolute top-1.5 right-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-white"
			></span>
		{:else}
			<CalendarClock class="h-4.5 w-4.5" />
		{/if}
	</a>
{:else if live}
	<a
		{href}
		onclick={onLinkClick}
		class="mt-2 mb-1 flex shrink-0 items-center gap-2.5 rounded-xl bg-[#b94a48] px-3 py-2.5 text-white shadow-[0_10px_25px_rgba(221,91,93,0.16)] transition hover:brightness-110"
	>
		<div class="relative h-9 w-6 shrink-0 overflow-hidden rounded bg-black/20">
			{#if broadcast.coverUrl}
				<BlurhashImage
					src={broadcast.coverUrl}
					alt={broadcast.title}
					class="h-full w-full"
					imgClass="object-cover"
					loading="eager"
				/>
			{:else}
				<div class="flex h-full w-full items-center justify-center">
					<Radio class="h-3.5 w-3.5" />
				</div>
			{/if}
			<span class="absolute top-0.5 right-0.5 h-1.5 w-1.5 animate-pulse rounded-full bg-white"
			></span>
		</div>
		<div class="min-w-0 flex-1">
			<p
				class="flex items-center gap-1 text-[8px] font-bold tracking-[0.08em] text-white uppercase"
			>
				<span class="h-1 w-1 rounded-full bg-white"></span>
				<span class="truncate">{strings.nav.listeningNow}</span>
				<LiveBars tone="light" size="xs" class="shrink-0" />
			</p>
			<MarqueeText class="mt-0.5 text-[10px] font-bold" text={broadcast.title} />
			<p class="truncate text-[8px] text-white">
				{strings.nav.hostedBy(host)}
			</p>
			<BroadcastParticipants
				participants={broadcast.participants}
				listeners={broadcast.listeners}
				live
			/>
		</div>
		<ArrowUpRight class="h-3.5 w-3.5 text-white/80" />
	</a>
{:else}
	<a
		{href}
		onclick={onLinkClick}
		class="mt-2 mb-1 flex shrink-0 items-center gap-2.5 rounded-xl border border-warning-500/25 bg-warning-500/10 px-3 py-2.5 text-foreground shadow-[0_8px_20px_rgba(245,158,11,0.12)] transition hover:bg-warning-500/15"
	>
		<div class="relative h-9 w-6 shrink-0 overflow-hidden rounded bg-warning-500/15">
			{#if broadcast.coverUrl}
				<BlurhashImage
					src={broadcast.coverUrl}
					alt={broadcast.title}
					class="h-full w-full"
					imgClass="object-cover"
					loading="eager"
				/>
			{:else}
				<div class="flex h-full w-full items-center justify-center">
					<CalendarClock class="h-3.5 w-3.5 text-warning-700 dark:text-warning-300" />
				</div>
			{/if}
		</div>
		<div class="min-w-0 flex-1">
			<p
				class="flex items-center gap-1 text-[8px] font-bold tracking-[0.08em] text-warning-700 uppercase dark:text-warning-300"
			>
				<CalendarClock class="h-2.5 w-2.5" />
				{strings.nav.scheduledBadge}
			</p>
			<MarqueeText class="mt-0.5 text-[10px] font-bold" text={broadcast.title} />
			<p class="truncate text-[8px] text-muted-foreground">
				{scheduledAtLabel}
			</p>
			<p class="truncate text-[8px] text-muted-foreground">
				{strings.nav.hostedBy(host)}
			</p>
			<BroadcastParticipants
				participants={broadcast.participants}
				listeners={broadcast.listeners}
			/>
		</div>
		<ArrowUpRight class="h-3.5 w-3.5 text-muted-foreground" />
	</a>
{/if}
