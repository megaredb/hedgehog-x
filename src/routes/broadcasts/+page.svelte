<script lang="ts">
	import { browser } from '$app/environment';
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { goto, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import {
		ArrowRight,
		CalendarDays,
		Lock,
		Play,
		Plus,
		Radio,
		Search,
		Users,
		X
	} from '@lucide/svelte';
	import BroadcastOwnerActions from '$lib/components/broadcasts/BroadcastOwnerActions.svelte';
	import { broadcastItemLabel, normalizeBroadcastSearch } from '$lib/broadcasts/list';
	import { pluralRu } from '$lib/utils/plural';
	import { formatLocalDateTime } from '$lib/utils/time';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type Scope = 'all' | 'official' | 'community' | 'mine';
	function normalizeScope(value: string | null): Scope {
		return value === 'official' || value === 'community' || value === 'mine' ? value : 'all';
	}
	let scope = $derived.by<Scope>(() => {
		const value = normalizeScope(page.url.searchParams.get('scope'));
		return value === 'mine' && !data.currentUserId ? 'all' : value;
	});
	let showSubscriptionPrompt = $state(false);
	const hasQuery = $derived(Boolean(data.searchQuery));

	function searchTargetUrl(value: string): string {
		const url = new URL(page.url);
		const normalized = normalizeBroadcastSearch(value);
		if (normalized) url.searchParams.set('q', normalized);
		else url.searchParams.delete('q');
		url.searchParams.delete('created');
		url.searchParams.delete('updated');
		return resolve('/broadcasts') + url.search + url.hash;
	}

	function submitSearch(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const value = new FormData(form).get('q');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- target is built from resolve()
		void goto(searchTargetUrl(typeof value === 'string' ? value : ''), {
			noScroll: true,
			keepFocus: true
		});
	}

	function clearSearch() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- target is built from resolve()
		void goto(searchTargetUrl(''), { noScroll: true, keepFocus: true });
	}

	function setScope(next: Scope) {
		scope = next;
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('scope', next);
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		replaceState(url, page.state);
	}
	const scopedBroadcasts = $derived(
		data.broadcasts.filter((broadcast) =>
			scope === 'all'
				? true
				: scope === 'official'
					? !broadcast.hostUserId
					: scope === 'community'
						? Boolean(broadcast.hostUserId)
						: broadcast.hostUserId === data.currentUserId
		)
	);
	const officialCount = $derived(
		data.broadcasts.filter((broadcast) => !broadcast.hostUserId).length
	);
	const communityCount = $derived(
		data.broadcasts.filter((broadcast) => broadcast.hostUserId).length
	);
	const mineCount = $derived(
		data.currentUserId
			? data.broadcasts.filter((broadcast) => broadcast.hostUserId === data.currentUserId).length
			: 0
	);
	const scopeOptions = $derived<Array<{ key: Scope; label: string; count: number }>>([
		{ key: 'all', label: strings.broadcasts.scopeAll, count: data.broadcasts.length },
		{ key: 'official', label: strings.broadcasts.scopeOfficial, count: officialCount },
		{ key: 'community', label: strings.broadcasts.scopeCommunity, count: communityCount },
		...(data.currentUserId
			? [{ key: 'mine' as const, label: strings.broadcasts.scopeMine, count: mineCount }]
			: [])
	]);
	const liveBroadcasts = $derived(
		scopedBroadcasts.filter((broadcast) => broadcast.kind === 'live')
	);
	const replays = $derived(scopedBroadcasts.filter((broadcast) => broadcast.kind === 'published'));
	const scheduledBroadcasts = $derived(
		scopedBroadcasts
			.filter((broadcast) => broadcast.kind === 'scheduled')
			.sort(
				(a, b) => new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime()
			)
	);

	const notice = $derived(
		page.url.searchParams.get('created')
			? strings.broadcasts.createdNotice
			: page.url.searchParams.get('updated')
				? strings.broadcasts.updatedNotice
				: null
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

<svelte:head><title>{pageTitle(strings.broadcasts.pageTitle)}</title></svelte:head>

{#snippet hostBadge(broadcast: (typeof data.broadcasts)[number])}
	{#if broadcast.hostUserId}
		<span
			class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary"
		>
			{strings.broadcasts.communityHostBadge(
				broadcast.hostName ?? strings.broadcasts.guestHostFallback
			)}
		</span>
	{:else}
		<span
			class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
		>
			{strings.broadcasts.officialBadge}
		</span>
	{/if}
	{#if broadcast.versionId !== 'default' && broadcast.versionTitle}
		<span
			class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
		>
			{strings.broadcasts.voiceVersionLabel(broadcast.versionTitle)}
		</span>
	{/if}
{/snippet}

{#snippet chapterDetails(broadcast: (typeof data.broadcasts)[number])}
	{#if broadcast.chapterTitle}
		<div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
			<span class="min-w-0 truncate">
				{broadcast.bookTitle} · {broadcast.volumeTitle} · {broadcast.chapterTitle}
			</span>
			<span
				class="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold whitespace-nowrap"
			>
				{broadcast.itemCount}
				{pluralRu(broadcast.itemCount, ...strings.broadcasts.programChapterForms)}
			</span>
		</div>
	{/if}
	{#if broadcast.itemCount > 1 && broadcast.itemsPreview.length > 0}
		<div class="mt-2 rounded-xl border border-border/50 bg-muted/25 px-2.5 py-2">
			<ol class="space-y-0.5 text-[10px] leading-relaxed text-muted-foreground">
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
					<li class="pl-4 text-[10px] font-medium text-muted-foreground/80">
						{strings.broadcasts.listItemsMore(broadcast.itemsHiddenCount)}
					</li>
				{/if}
			</ol>
		</div>
	{/if}
{/snippet}

<div class="layout-content space-y-8 py-8 md:py-12">
	<section
		class="relative overflow-hidden rounded-[2rem] border border-border/60 bg-[radial-gradient(circle_at_15%_20%,rgba(211,95,92,0.18),transparent_38%),radial-gradient(circle_at_85%_90%,rgba(16,185,129,0.13),transparent_35%)] p-6 md:p-10"
	>
		<div class="relative z-10 max-w-2xl">
			<div
				class="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-[11px] font-bold tracking-wide text-red-500 uppercase"
			>
				<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500"></span>
				{strings.broadcasts.heroBadge}
			</div>
			<h1 class="mt-4 text-3xl font-extrabold tracking-tight md:text-5xl">
				{strings.broadcasts.pageTitle}
			</h1>
			<p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
				{strings.broadcasts.heroDescription}
			</p>
			<div class="mt-6 flex flex-wrap gap-2">
				<span class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
					<span class="font-bold text-foreground">{liveBroadcasts.length}</span>
					<span class="text-muted-foreground">{strings.broadcasts.statLiveNow}</span>
				</span>
				<span class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
					<span class="font-bold text-foreground">{scheduledBroadcasts.length}</span>
					<span class="text-muted-foreground">{strings.broadcasts.statScheduled}</span>
				</span>
				<span class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
					<span class="font-bold text-foreground">{replays.length}</span>
					<span class="text-muted-foreground"
						>{pluralRu(replays.length, ...strings.broadcasts.replayForms)}</span
					>
				</span>
			</div>
		</div>
		<Radio class="pointer-events-none absolute -right-8 -bottom-12 h-56 w-56 text-foreground/3" />
	</section>

	{#if data.isAuthenticated}
		{#if notice}
			<p
				class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
				role="status"
			>
				{notice}
			</p>
		{/if}
		{#if page.form?.error}
			<p
				class="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				{page.form.error}
			</p>
		{:else if page.form?.success}
			<p
				class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
				role="status"
			>
				{page.form.message ?? strings.subscription.doneFallback}
			</p>
		{/if}
	{/if}

	{#if showSubscriptionPrompt}
		<div
			class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-100"
			role="status"
		>
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="flex gap-2">
					<Lock class="mt-0.5 h-4 w-4 shrink-0" />
					<div>
						<p class="font-semibold">{strings.broadcasts.subRequiredTitle}</p>
						<p class="mt-1 text-xs opacity-80">{strings.broadcasts.subRequiredDesc}</p>
					</div>
				</div>
				<div class="flex shrink-0 gap-2">
					<Button href={resolve('/subscription')} size="sm"
						>{strings.broadcasts.subscribeCtaBtn}</Button
					>
					<Button variant="ghost" size="sm" onclick={() => (showSubscriptionPrompt = false)}
						>{strings.broadcasts.laterBtn}</Button
					>
				</div>
			</div>
		</div>
	{/if}

	<div class="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
		<div
			class="flex w-fit flex-wrap items-center gap-1 rounded-xl border bg-muted/30 p-1"
			role="group"
			aria-label={strings.broadcasts.scopeGroupAria}
		>
			{#each scopeOptions as option (option.key)}
				<button
					type="button"
					class="rounded-lg px-3 py-1.5 text-xs font-medium transition {scope === option.key
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'}"
					onclick={() => setScope(option.key)}
					aria-pressed={scope === option.key}
				>
					{option.label}
					<span class="ml-1 text-[10px] text-muted-foreground">{option.count}</span>
				</button>
			{/each}
		</div>

		<div class="flex w-full flex-wrap items-center gap-2 xl:w-auto xl:justify-end">
			<form
				class="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-none"
				method="GET"
				role="search"
				onsubmit={submitSearch}
			>
				<div class="relative min-w-0 flex-1 sm:w-64">
					<Search
						class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground"
					/>
					<Input
						type="search"
						name="q"
						value={data.searchQuery}
						placeholder={strings.broadcasts.listSearchPlaceholder}
						aria-label={strings.broadcasts.listSearchAria}
						class="pl-8"
						maxlength={80}
					/>
				</div>
				<Button type="submit" variant="outline" size="sm"
					>{strings.broadcasts.listSearchSubmit}</Button
				>
				{#if hasQuery}
					<Button type="button" variant="ghost" size="sm" onclick={clearSearch} class="gap-1.5">
						<X class="h-3.5 w-3.5" />
						{strings.broadcasts.listSearchReset}
					</Button>
				{/if}
				<input type="hidden" name="scope" value={scope} />
			</form>
			{#if data.isAuthenticated}
				{#if data.canHost}
					<Button href={resolve('/broadcasts/new')} class="gap-1.5">
						<Plus class="h-4 w-4" />
						{strings.broadcasts.createTitle}
					</Button>
				{:else}
					<Button class="gap-1.5" onclick={() => (showSubscriptionPrompt = true)}>
						<Lock class="h-4 w-4" />
						{strings.broadcasts.createTitle}
					</Button>
				{/if}
			{/if}
		</div>
	</div>

	{#if liveBroadcasts.length > 0}
		<section class="space-y-4">
			<div class="flex flex-wrap items-center gap-2">
				<span class="h-2 w-2 animate-pulse rounded-full bg-red-500"></span>
				<h2 class="text-sm font-bold tracking-wide uppercase">
					{strings.broadcasts.liveSectionTitle}
				</h2>
				<Badge variant="outline">{liveBroadcasts.length}</Badge>
			</div>

			<div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
				{#each liveBroadcasts as broadcast (broadcast.id)}
					<div class="flex h-full min-w-0 flex-col gap-2">
						<a
							href={resolve('/broadcasts/[id]', { id: broadcast.id })}
							class="group flex flex-1 flex-col overflow-hidden rounded-2xl border border-red-500/30 bg-card transition duration-300 hover:-translate-y-1 hover:border-red-500/60 hover:shadow-xl"
						>
							<div class="relative aspect-video overflow-hidden bg-muted">
								{#if broadcast.coverUrl}
									<img
										src={broadcast.coverUrl}
										alt={broadcast.title}
										class="h-full w-full object-cover transition duration-700 group-hover:scale-105"
										loading="lazy"
									/>
								{:else}
									<div
										class="flex h-full items-center justify-center bg-linear-to-br from-red-500/20 to-background"
									>
										<Radio class="h-12 w-12 text-red-500/60" />
									</div>
								{/if}
								<div
									class="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"
								></div>
								<span
									class="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[9px] font-bold tracking-wide text-white uppercase shadow-lg"
								>
									<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-white"></span>
									Live
								</span>
								<span
									class="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-md"
								>
									<Users class="h-3 w-3" />
									{broadcast.listeners}
								</span>
							</div>
							<div class="flex flex-1 flex-col p-4">
								<h3 class="line-clamp-2 text-sm leading-snug font-bold">{broadcast.title}</h3>
								{@render hostBadge(broadcast)}
								{@render chapterDetails(broadcast)}
								{#if broadcast.description}
									<p class="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
										{broadcast.description}
									</p>
								{/if}
								<div
									class="mt-auto flex items-center justify-between gap-2 pt-4 text-[10px] text-muted-foreground"
								>
									<span>{formatDuration(broadcast.durationSeconds)}</span>
									<span
										class="inline-flex items-center gap-1 font-semibold text-red-500 opacity-0 transition group-hover:opacity-100"
										>{strings.broadcasts.openAction} <ArrowRight class="h-3 w-3" /></span
									>
								</div>
							</div>
						</a>
						{#if scope === 'mine' && data.currentUserId && broadcast.hostUserId === data.currentUserId}
							<BroadcastOwnerActions {broadcast} />
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	{#if scheduledBroadcasts.length > 0}
		<section class="space-y-4">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 class="text-xl font-bold tracking-tight">
						{strings.broadcasts.scheduledSectionTitle}
					</h2>
					<p class="mt-1 text-xs text-muted-foreground">
						{strings.broadcasts.scheduledSectionDesc}
					</p>
				</div>
				<Badge variant="outline">{scheduledBroadcasts.length}</Badge>
			</div>

			<div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
				{#each scheduledBroadcasts as broadcast (broadcast.id)}
					<div class="flex h-full min-w-0 flex-col gap-2">
						<a
							href={resolve('/broadcasts/[id]', { id: broadcast.id })}
							class="group flex flex-1 flex-col overflow-hidden rounded-2xl border border-amber-500/30 bg-card transition duration-300 hover:-translate-y-1 hover:border-amber-500/60 hover:shadow-xl"
						>
							<div class="relative aspect-video overflow-hidden bg-muted">
								{#if broadcast.coverUrl}
									<img
										src={broadcast.coverUrl}
										alt={broadcast.title}
										class="h-full w-full object-cover transition duration-700 group-hover:scale-105"
										loading="lazy"
									/>
								{:else}
									<div
										class="flex h-full items-center justify-center bg-linear-to-br from-amber-500/20 to-background"
									>
										<CalendarDays class="h-12 w-12 text-amber-500/60" />
									</div>
								{/if}
								<div
									class="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"
								></div>
								<span
									class="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[9px] font-bold tracking-wide text-amber-950 uppercase shadow-lg"
								>
									<CalendarDays class="h-3 w-3" />
									{strings.broadcasts.soonBadge}
								</span>
								<span
									class="absolute right-3 bottom-3 rounded-full bg-black/65 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-md"
									>{formatDateTime(broadcast.scheduledStartAt)}</span
								>
							</div>
							<div class="flex flex-1 flex-col p-4">
								<h3 class="line-clamp-2 text-sm leading-snug font-bold">{broadcast.title}</h3>
								{@render hostBadge(broadcast)}
								{@render chapterDetails(broadcast)}
								<div
									class="mt-auto flex items-center justify-between gap-2 pt-4 text-[10px] text-muted-foreground"
								>
									<span class="inline-flex items-center gap-1"
										><Users class="h-3 w-3" />
										{strings.broadcasts.listenersOnPage(broadcast.listeners)}</span
									>
									<span
										class="inline-flex items-center gap-1 font-semibold text-amber-600 opacity-0 transition group-hover:opacity-100 dark:text-amber-400"
										>{strings.broadcasts.openAction} <ArrowRight class="h-3 w-3" /></span
									>
								</div>
							</div>
						</a>
						{#if scope === 'mine' && data.currentUserId && broadcast.hostUserId === data.currentUserId}
							<BroadcastOwnerActions {broadcast} />
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	{#if replays.length > 0}
		<section class="space-y-4">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 class="text-xl font-bold tracking-tight">
						{strings.broadcasts.replaysSectionTitle}
					</h2>
					<p class="mt-1 text-xs text-muted-foreground">
						{strings.broadcasts.replaysSectionDesc}
					</p>
				</div>
				<Badge variant="outline">{replays.length}</Badge>
			</div>

			<div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
				{#each replays as broadcast (broadcast.id)}
					<div class="flex h-full min-w-0 flex-col gap-2">
						<a
							href={resolve('/broadcasts/[id]', { id: broadcast.id })}
							class="group flex flex-1 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl"
						>
							<div class="relative aspect-video overflow-hidden bg-muted">
								{#if broadcast.coverUrl}
									<img
										src={broadcast.coverUrl}
										alt={broadcast.title}
										class="h-full w-full object-cover transition duration-700 group-hover:scale-105"
										loading="lazy"
									/>
								{:else}
									<div
										class="flex h-full items-center justify-center bg-linear-to-br from-primary/15 to-background"
									>
										<Radio class="h-12 w-12 text-primary/50" />
									</div>
								{/if}
								<div
									class="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"
								></div>
								<span
									class="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[9px] font-bold tracking-wide text-white uppercase backdrop-blur-md"
								>
									<Play class="h-3 w-3 fill-current" /> Replay
								</span>
								<span
									class="absolute right-3 bottom-3 rounded-full bg-black/65 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-md"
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
							</div>
							<div class="flex flex-1 flex-col p-4">
								<h3 class="line-clamp-2 text-sm leading-snug font-bold">{broadcast.title}</h3>
								{@render hostBadge(broadcast)}
								{@render chapterDetails(broadcast)}
								{#if broadcast.description}
									<p class="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
										{broadcast.description}
									</p>
								{/if}
								<div
									class="mt-auto flex items-center justify-between gap-2 pt-4 text-[10px] text-muted-foreground"
								>
									<span class="inline-flex items-center gap-1"
										><CalendarDays class="h-3 w-3" />
										{formatDate(
											broadcast.publishedAt ?? broadcast.endedAt ?? broadcast.scheduledStartAt
										)}</span
									>
									<span
										class="inline-flex items-center gap-1 font-semibold text-primary opacity-0 transition group-hover:opacity-100"
										>{strings.broadcasts.watchAction} <ArrowRight class="h-3 w-3" /></span
									>
								</div>
							</div>
						</a>
						{#if scope === 'mine' && data.currentUserId && broadcast.hostUserId === data.currentUserId}
							<BroadcastOwnerActions {broadcast} />
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{:else if scopedBroadcasts.length === 0}
		<div class="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
			<Radio class="mx-auto h-9 w-9 text-muted-foreground/50" />
			<p class="mt-3 text-sm font-medium">
				{hasQuery
					? strings.broadcasts.listSearchEmptyTitle
					: scope === 'all'
						? strings.broadcasts.emptyAllTitle
						: scope === 'mine'
							? strings.broadcasts.emptyMineTitle
							: strings.broadcasts.emptyScopeTitle}
			</p>
			<p class="mt-1 text-xs text-muted-foreground">
				{hasQuery ? strings.broadcasts.listSearchEmptyDesc : strings.broadcasts.emptyDescription}
			</p>
		</div>
	{/if}
</div>
