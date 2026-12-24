<script lang="ts">
	import { browser } from '$app/environment';
	import { resolve } from '$app/paths';
	import { ArrowRight, CalendarDays, Play, Users } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { broadcastItemLabel, type BroadcastListItemSnapshot } from '$lib/entities/broadcast';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { formatLocalDateTime } from '$lib/shared/lib/utils';
	import BroadcastCover from '$lib/features/broadcasts/ui/BroadcastCover.svelte';
	import BroadcastOwnerActions from '$lib/features/broadcasts/ui/BroadcastOwnerActions.svelte';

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

	const ctaClass = $derived(
		tone === 'live'
			? 'text-red-500'
			: tone === 'scheduled'
				? 'text-warning-600 dark:text-warning-400'
				: 'text-primary'
	);

	function formatDate(value: Date | string): string {
		return new Date(value).toLocaleDateString('ru-RU', {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			...(browser ? {} : { timeZone: 'Europe/Moscow' })
		});
	}

	function formatDateTime(value: Date | string): string {
		return formatLocalDateTime(value, {
			style: 'long',
			timeZone: browser ? undefined : 'Europe/Moscow'
		});
	}

	function formatDuration(seconds: number): string {
		const safe = Math.max(0, Math.floor(seconds));
		const hours = Math.floor(safe / 3600);
		const minutes = Math.floor((safe % 3600) / 60);
		return hours > 0
			? strings.broadcasts.durationHoursMinutes(hours, minutes)
			: strings.broadcasts.durationMinutes(minutes);
	}
</script>

<div class="flex h-full min-w-0 flex-col gap-2">
	<a href={resolve('/broadcasts/[id]', { id: broadcast.id })} class={cardClass}>
		<div class="relative aspect-video overflow-hidden bg-muted">
			<BroadcastCover src={broadcast.coverUrl} alt={broadcast.title} {tone} />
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
					>{formatDateTime(broadcast.scheduledStartAt)}</span
				>
			{:else}
				<span
					class="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold tracking-wide text-white uppercase backdrop-blur-md"
				>
					<Play class="h-3 w-3 fill-current" />
					{strings.broadcasts.statusReplayShort}
				</span>
				<span
					class="absolute right-3 bottom-3 rounded-full bg-black/65 px-2 py-1 text-xs font-semibold text-white backdrop-blur-md"
					>{formatDuration(broadcast.durationSeconds)}</span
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
		<div class="flex flex-1 flex-col p-4">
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
			<div
				class="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted-foreground"
			>
				{#if tone === 'live'}
					<span>{formatDuration(broadcast.durationSeconds)}</span>
				{:else if tone === 'scheduled'}
					<span class="inline-flex items-center gap-1"
						><Users class="h-3 w-3" />
						{strings.broadcasts.listenersOnPage(broadcast.listeners)}</span
					>
				{:else}
					<span class="inline-flex items-center gap-1"
						><CalendarDays class="h-3 w-3" />
						{formatDate(
							broadcast.publishedAt ?? broadcast.endedAt ?? broadcast.scheduledStartAt
						)}</span
					>
				{/if}
				<span
					class="inline-flex items-center gap-1 font-semibold {ctaClass} opacity-0 transition group-hover:opacity-100"
					>{tone === 'replay' ? strings.broadcasts.watchAction : strings.broadcasts.openAction}
					<ArrowRight class="h-3 w-3" /></span
				>
			</div>
		</div>
	</a>
	{#if showOwnerActions}
		<BroadcastOwnerActions {broadcast} />
	{/if}
</div>
