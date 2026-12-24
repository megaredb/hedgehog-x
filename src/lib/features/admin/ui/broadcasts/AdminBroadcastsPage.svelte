<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import ChapterPicker from '$lib/features/broadcasts/ui/ChapterPicker.svelte';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import {
		autosave,
		autosaveEnhance,
		dirtyForm,
		type AutosaveStatus
	} from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { getBroadcastItemsView, normalizeBroadcastSearch } from '$lib/entities/broadcast';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import {
		Activity,
		BarChart3,
		CalendarClock,
		CheckCircle2,
		Eye,
		Heart,
		Image as ImageIcon,
		MessageCircle,
		Pencil,
		Play,
		Plus,
		Radio,
		RefreshCw,
		Search,
		Send,
		Square,
		Trash2,
		Users
	} from '@lucide/svelte';
	import {
		formatLocalDateTime,
		formatLocalDateTimeInput,
		getLocalTimeZoneLabel,
		localDateTimeInputToIso
	} from '$lib/shared/lib/utils';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';

	type PageData = AdminBroadcastsPageData;

	let { data }: { data: PageData } = $props();
	let editingId = $state<string | null>(null);
	let editingStarted = $state(false);
	let title = $state('');
	let chapterId = $state('');
	let scheduledStartAt = $state('');
	const scheduledStartAtIso = $derived(browser ? localDateTimeInputToIso(scheduledStartAt) : '');
	const timeZoneLabel = $derived(browser ? getLocalTimeZoneLabel(scheduledStartAt) : '');
	let coverUrl = $state('');
	let description = $state('');
	let saveRecording = $state(true);
	let publishAfterEnd = $state(true);
	let chatEnabled = $state(true);
	let submitting = $state(false);
	let editorDirty = $state(false);
	let editorSaved = $state(false);
	let confirmDiscardOpen = $state(false);
	let pendingDiscardAction: (() => void) | null = null;
	let deleteConfirmId = $state<string | null>(null);
	let deleteFormEl = $state<HTMLFormElement | null>(null);
	let accessStatus = $state<AutosaveStatus>('idle');
	let formOpen = $state(false);
	// Bumped whenever the editor resets/switches rows so the stateful chapter
	// picker remounts from the new `selected` value.
	let editorInstance = $state(0);
	let broadcastViewAll = $state(untrack(() => data.featureSettings.broadcastViewAll));
	let broadcastCreateAll = $state(untrack(() => data.featureSettings.broadcastCreateAll));
	let broadcastCoverUploads = $state(untrack(() => data.featureSettings.broadcastCoverUploads));
	let activeFilter = $state<'all' | 'live' | 'scheduled' | 'ended'>(
		untrack(() => {
			const value = page.url.searchParams.get('filter');
			return value === 'live' || value === 'scheduled' || value === 'ended' ? value : 'all';
		})
	);

	function setBroadcastFilter(value: 'all' | 'live' | 'scheduled' | 'ended') {
		activeFilter = value;
		const url = new URL(page.url);
		if (value === 'all') url.searchParams.delete('filter');
		else url.searchParams.set('filter', value);
		url.searchParams.delete('page');
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/broadcasts') + url.search + url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}

	function setBroadcastSearch(raw: string) {
		const q = normalizeBroadcastSearch(raw);
		const url = new URL(page.url);
		if (q) url.searchParams.set('q', q);
		else url.searchParams.delete('q');
		url.searchParams.delete('page');
		url.searchParams.delete('created');
		url.searchParams.delete('updated');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved base + query string
		void goto(resolve('/admin/broadcasts') + url.search + url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}

	function handleBroadcastSearch(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const value = new FormData(form).get('q');
		setBroadcastSearch(typeof value === 'string' ? value : '');
	}

	function setBroadcastPage(nextPage: number) {
		const url = new URL(page.url);
		if (nextPage <= 1) url.searchParams.delete('page');
		else url.searchParams.set('page', String(nextPage));
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/broadcasts') + url.search + url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}

	function clearBroadcastSearch() {
		setBroadcastSearch('');
	}

	function toLocalInput(date: Date): string {
		return formatLocalDateTimeInput(date, browser ? undefined : 'Europe/Moscow');
	}

	function defaultStart(): string {
		return toLocalInput(new Date(Date.now() + 60 * 60 * 1000));
	}

	function resetForm() {
		editorInstance += 1;
		editingId = null;
		editingStarted = false;
		title = '';
		chapterId = '';
		scheduledStartAt = defaultStart();
		coverUrl = '';
		description = '';
		saveRecording = true;
		publishAfterEnd = true;
		chatEnabled = true;
		editorDirty = false;
		editorSaved = false;
		formOpen = false;
	}

	function guardDirty(action: () => void) {
		if (formOpen && editingId && editorDirty && !submitting) {
			pendingDiscardAction = action;
			confirmDiscardOpen = true;
			return;
		}
		action();
	}

	function editBroadcast(row: PageData['broadcasts'][number]) {
		guardDirty(() => {
			editorInstance += 1;
			editingId = row.id;
			editingStarted = Boolean(row.startedAt);
			title = row.title;
			chapterId = row.chapterId;
			scheduledStartAt = toLocalInput(new Date(row.scheduledStartAt));
			coverUrl = row.coverUrl ?? '';
			description = row.description ?? '';
			saveRecording = row.saveRecording;
			publishAfterEnd = row.publishAfterEnd;
			chatEnabled = row.chatEnabled;
			editorDirty = false;
			editorSaved = false;
			formOpen = true;
		});
	}

	function broadcastElapsed(row: PageData['broadcasts'][number]): number {
		const start = row.startedAt ? new Date(row.startedAt).getTime() : 0;
		if (!start) return 0;
		const end = row.endedAt ? new Date(row.endedAt).getTime() : Date.now();
		return Math.max(0, Math.min(row.durationSeconds, (end - start) / 1000));
	}

	function formatDurationShort(seconds: number): string {
		const safe = Math.max(0, Math.floor(seconds));
		const h = Math.floor(safe / 3600);
		const m = Math.floor((safe % 3600) / 60);
		return h > 0
			? `${h}:${String(m).padStart(2, '0')}`
			: `${m} ${adminStrings.analyticsChartMinUnit}`;
	}

	// Круговые счётчики считаются SQL по всему результату поиска, а не по текущей странице.
	const liveCount = $derived(data.stats.live);
	const scheduledCount = $derived(data.stats.scheduled);
	const endedCount = $derived(data.stats.ended);
	const totalViews = $derived(data.stats.views);
	const totalViewers = $derived(data.stats.uniqueViewers);
	const totalMessages = $derived(data.stats.messages);
	const formError = $derived.by(() => {
		const form = page.form;
		if (!form || typeof form !== 'object' || !('error' in form)) return '';
		const error = form.error;
		return typeof error === 'string' ? error : '';
	});
	// Фильтр статуса применяется на сервере до пагинации; клиент показывает страницу как есть.
	const filteredBroadcasts = $derived(data.broadcasts);

	function viewerNames(row: PageData['broadcasts'][number]): string {
		const names = row.viewers.map((viewer) => viewer.name);
		return names.length > 6
			? names.slice(0, 6).join(', ') +
					`${adminStrings.broadcastsMoreNamesPrefix}${names.length - 6}`
			: names.join(', ');
	}

	function statusLabel(kind: string): string {
		if (kind === 'live') return adminStrings.broadcastsStatusLive;
		if (kind === 'published') return adminStrings.broadcastsStatusPublished;
		if (kind === 'ended') return adminStrings.broadcastsStatusEnded;
		return adminStrings.broadcastsStatusScheduled;
	}

	function statusClass(kind: string): string {
		if (kind === 'live') return 'border-red-500/30 bg-red-500/10 text-red-600';
		if (kind === 'published')
			return 'border-success-500/30 bg-success-500/10 text-success-700 dark:text-success-300';
		if (kind === 'ended') return 'border-warning-500/30 bg-warning-500/10 text-warning-600';
		return 'border-info-500/30 bg-info-500/10 text-info-600';
	}

	function formatDate(value: Date | string | null): string {
		return formatLocalDateTime(value, {
			style: 'numeric',
			timeZone: browser ? undefined : 'Europe/Moscow'
		});
	}

	resetForm();
</script>

<svelte:head><title>{adminTitle(adminStrings.broadcastsTitle)}</title></svelte:head>

<div class="space-y-6">
	<header class="flex flex-wrap items-end justify-between gap-3 xl:flex-nowrap">
		<div class="min-w-0">
			<div class="flex items-center gap-2">
				<Radio class="h-5 w-5 text-primary" />
				<h1 class="text-2xl font-bold tracking-tight">{adminStrings.broadcastsTitle}</h1>
			</div>
			<p class="mt-1 text-sm text-muted-foreground">
				{adminStrings.broadcastsSubtitle}
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<form method="POST" action="?/syncBroadcasts" use:enhance>
				<Button type="submit" size="sm" variant="outline" class="gap-1.5">
					<RefreshCw class="h-4 w-4" /> Обновить статусы
				</Button>
			</form>
			<Button size="sm" variant="outline" class="gap-1.5" href={resolve('/admin/broadcasts/assets')}
				><ImageIcon class="h-4 w-4" /> Реакции, стикеры и GIF</Button
			>
			<Button size="sm" class="gap-1.5" href={resolve('/admin/broadcasts/new')}
				><Plus class="h-4 w-4" /> {adminStrings.broadcastsNewBtn}</Button
			>
		</div>
	</header>

	<section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		<Card class="border-red-500/20 bg-red-500/[0.03]">
			<CardContent class="flex items-center gap-3 p-4">
				<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-500"
					><Activity class="h-4 w-4" /></span
				>
				<div>
					<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
						{adminStrings.broadcastsStatLive}
					</p>
					<p class="text-xl font-bold">{liveCount}</p>
				</div>
			</CardContent>
		</Card>
		<Card>
			<CardContent class="flex items-center gap-3 p-4">
				<span
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-info-500/10 text-info-500"
					><CalendarClock class="h-4 w-4" /></span
				>
				<div>
					<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
						{adminStrings.broadcastsStatScheduled}
					</p>
					<p class="text-xl font-bold">{scheduledCount}</p>
				</div>
			</CardContent>
		</Card>
		<Card>
			<CardContent class="flex items-center gap-3 p-4">
				<span
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-success-500/10 text-success-500"
					><CheckCircle2 class="h-4 w-4" /></span
				>
				<div>
					<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
						{adminStrings.broadcastsStatEnded}
					</p>
					<p class="text-xl font-bold">{endedCount}</p>
				</div>
			</CardContent>
		</Card>
		<Card>
			<CardContent class="flex items-center gap-3 p-4">
				<span
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500"
					><BarChart3 class="h-4 w-4" /></span
				>
				<div>
					<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
						{adminStrings.broadcastsStatViewersViews}
					</p>
					<p class="text-xl font-bold">{totalViewers} / {totalViews}</p>
					<p class="text-[10px] text-muted-foreground">
						{totalMessages}
						{pluralRu(totalMessages, ...adminStrings.broadcastsMessageForms)}
					</p>
				</div>
			</CardContent>
		</Card>
	</section>
	<form
		class="flex w-full flex-wrap items-center gap-2"
		method="GET"
		role="search"
		onsubmit={handleBroadcastSearch}
	>
		<div class="relative w-full min-w-0 sm:max-w-md">
			<Search class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
			<Input
				type="search"
				name="q"
				value={data.searchQuery}
				placeholder={adminStrings.broadcastsSearchPlaceholder}
				aria-label={adminStrings.broadcastsSearchAria}
				class="pl-8"
				maxlength={80}
			/>
		</div>
		<Button type="submit" variant="outline" size="sm">
			{adminStrings.broadcastsFindBtn}
		</Button>
		{#if data.searchQuery}
			<Button type="button" variant="ghost" size="sm" onclick={clearBroadcastSearch}>
				{adminStrings.broadcastsResetBtn}
			</Button>
		{/if}
		{#if activeFilter !== 'all'}
			<input type="hidden" name="filter" value={activeFilter} />
		{/if}
	</form>
	<div class="flex flex-wrap items-center gap-2">
		{#each [['all', adminStrings.broadcastsFilterAll, data.stats.total], ['live', adminStrings.broadcastsFilterLive, liveCount], ['scheduled', adminStrings.broadcastsFilterScheduled, scheduledCount], ['ended', adminStrings.broadcastsFilterEnded, endedCount]] as [key, label, value] (key)}
			<button
				type="button"
				class="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition {activeFilter ===
				key
					? 'border-primary bg-primary/10 text-primary'
					: 'border-border/60 bg-card text-muted-foreground hover:bg-muted hover:text-foreground'}"
				onclick={() => setBroadcastFilter(key as typeof activeFilter)}
				>{label}<span class="rounded-full bg-background/60 px-1.5 py-0.5 text-[9px] font-bold"
					>{value}</span
				></button
			>
		{/each}
	</div>

	{#if formOpen}
		<Card id="broadcast-editor" class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					{#if editingId}<Pencil class="h-4 w-4" />
						{adminStrings.broadcastsEditTitle}{:else}<Plus class="h-4 w-4" />
						{adminStrings.broadcastsNewBtn}{/if}
				</CardTitle>
				<CardDescription>{adminStrings.broadcastsEditorDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveBroadcast"
					enctype="multipart/form-data"
					use:enhance={() => {
						submitting = true;
						return async ({ update, result }) => {
							await preserveScroll(() => update({ reset: false }));
							submitting = false;
							if (result.type === 'success') {
								editorDirty = false;
								if (editingId) {
									editorSaved = true;
								} else {
									resetForm();
								}
							}
						};
					}}
					use:dirtyForm={{
						enabled: Boolean(editingId),
						onDirtyChange: (v) => {
							editorDirty = v;
							if (v) editorSaved = false;
						}
					}}
					class="space-y-4"
				>
					{#if formError}
						<p
							class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
							role="alert"
						>
							{formError}
						</p>
					{/if}
					<input type="hidden" name="id" value={editingId ?? ''} />
					<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
					<input type="hidden" name="saveRecording" value={String(saveRecording)} />
					<input type="hidden" name="publishAfterEnd" value={String(publishAfterEnd)} />
					<input type="hidden" name="chatEnabled" value={String(chatEnabled)} />
					<div class="grid gap-3 md:grid-cols-2">
						<div class="space-y-1.5">
							<Label for="broadcast-title">{adminStrings.broadcastsTitleLabel}</Label>
							<Input
								id="broadcast-title"
								name="title"
								bind:value={title}
								maxlength={255}
								required
							/>
						</div>
						<div class="space-y-1.5">
							<DateTimePicker
								name="scheduledStartAt"
								label={timeZoneLabel
									? `${adminStrings.broadcastsStartLabel} (${timeZoneLabel})`
									: adminStrings.broadcastsStartLabel}
								bind:value={scheduledStartAt}
								disallowPast={!editingStarted}
								required
							/>
						</div>
						<div class="space-y-1.5 md:col-span-2">
							<Label>{adminStrings.broadcastsChapterLabel}</Label>
							{#key editorInstance}
								<ChapterPicker
									books={data.library}
									selected={chapterId || null}
									selectedVersion="default"
									onSelect={(id) => (chapterId = id ?? '')}
								/>
							{/key}
						</div>
						<div class="space-y-1.5 md:col-span-2">
							<ImageField
								urlField="coverUrl"
								bind:value={coverUrl}
								label={adminStrings.broadcastsCoverLabel}
								hint={adminStrings.broadcastsCoverHint}
								aspect="wide"
							/>
						</div>
						<div class="space-y-1.5">
							<Label for="broadcast-description">{adminStrings.broadcastsDescLabel}</Label>
							<Textarea
								id="broadcast-description"
								name="description"
								bind:value={description}
								rows={2}
								maxlength={4000}
							/>
						</div>
					</div>

					<div class="grid gap-2 rounded-xl border bg-muted/20 p-4 sm:grid-cols-3">
						<label class="flex items-center gap-2 text-xs"
							><span>{adminStrings.broadcastsSaveRecording}</span><Switch
								bind:checked={saveRecording}
							/></label
						>
						<label class="flex items-center gap-2 text-xs"
							><span>{adminStrings.broadcastsPublishAfterEnd}</span><Switch
								bind:checked={publishAfterEnd}
								disabled={!saveRecording}
							/></label
						>
						<label class="flex items-center gap-2 text-xs"
							><span>{adminStrings.broadcastsChatEnabled}</span><Switch
								bind:checked={chatEnabled}
							/></label
						>
					</div>

					{#if editingId}
						<AdminFormSaveBar dirty={editorDirty} pending={submitting} justSaved={editorSaved}>
							{#snippet extraActions()}
								<Button
									type="button"
									variant="outline"
									size="sm"
									onclick={() => guardDirty(resetForm)}
								>
									{strings.common.close}
								</Button>
							{/snippet}
						</AdminFormSaveBar>
					{:else}
						<div class="flex flex-wrap gap-2">
							<Button type="submit" size="sm" disabled={submitting} class="gap-1.5"
								><Send class="h-4 w-4" /> {adminStrings.broadcastsCreateBtn}</Button
							>
							<Button type="button" variant="outline" size="sm" onclick={resetForm}>
								{strings.common.cancel}
							</Button>
						</div>
					{/if}
				</form>
			</CardContent>
		</Card>
	{/if}

	<Card class="border-border/60">
		<CardHeader class="flex flex-row items-start justify-between gap-3 pb-3">
			<div>
				<CardTitle class="text-base">{adminStrings.broadcastsTitle}</CardTitle>
				<CardDescription>{adminStrings.broadcastsListDesc}</CardDescription>
			</div>
			<Badge variant="outline">{filteredBroadcasts.length}</Badge>
		</CardHeader>
		<CardContent class="space-y-3">
			{#if data.broadcasts.length === 0}
				<div class="rounded-xl border border-dashed p-8 text-center">
					<Radio class="mx-auto h-8 w-8 text-muted-foreground/50" />
					<p class="mt-2 text-sm text-muted-foreground">
						{data.searchQuery
							? strings.broadcasts.listSearchEmptyTitle
							: adminStrings.broadcastsEmptyAll}
					</p>
				</div>
			{:else if filteredBroadcasts.length === 0}
				<div class="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
					{adminStrings.broadcastsEmptyFiltered}
				</div>
			{/if}
			{#each filteredBroadcasts as row (row.id)}
				{@const elapsed = broadcastElapsed(row)}
				{@const itemsView = getBroadcastItemsView(row.items, row.currentItemId)}
				<article
					class="rounded-2xl border border-border/60 bg-card p-4 transition hover:border-border"
				>
					<div class="flex flex-col gap-4 xl:flex-row">
						<div class="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-muted xl:w-44">
							{#if row.coverUrl}<img
									src={row.coverUrl}
									alt={row.title}
									class="h-full w-full object-cover"
									loading="lazy"
								/>{:else}<div class="flex h-full items-center justify-center">
									<Radio class="h-8 w-8 text-muted-foreground/50" />
								</div>{/if}
						</div>
						<div class="min-w-0 flex-1 space-y-3">
							<div class="flex flex-wrap items-start justify-between gap-2">
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-2">
										<h3 class="truncate text-sm font-semibold">{row.title}</h3>
										<Badge variant="outline" class={statusClass(row.kind)}
											>{statusLabel(row.kind)}</Badge
										>
										{#if itemsView.count > 0}
											<Badge variant="outline">
												{itemsView.count}
												{pluralRu(itemsView.count, ...strings.broadcasts.programChapterForms)}
											</Badge>
										{/if}
										{#if row.publishedAt}<Badge variant="secondary">Запись эфира</Badge>{/if}
										{#if row.hostUserId}<Badge variant="secondary"
												>{adminStrings.broadcastsCommunityPrefix}{row.hostName ??
													adminStrings.broadcastsGuestFallback}</Badge
											>{/if}
										{#if row.chatEnabled}<Badge variant="outline" class="gap-1"
												><MessageCircle class="h-3 w-3" />
												{adminStrings.broadcastsChatBadge}</Badge
											>{/if}
									</div>
									{#if itemsView.current}
										<p class="mt-1 truncate text-xs text-muted-foreground">
											{itemsView.current.bookTitle} · {itemsView.current.volumeTitle} ·
											{itemsView.current.title}
										</p>
									{/if}
									{#if itemsView.count > 1}
										<div
											class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground"
										>
											{#each itemsView.preview as item, index (item.id)}
												{#if index > 0}<span class="opacity-40">·</span>{/if}
												<span
													class={item.id === itemsView.current?.id
														? 'font-semibold text-foreground'
														: ''}
												>
													{item.title}
												</span>
											{/each}
											{#if itemsView.hiddenCount > 0}
												<span class="opacity-70">
													{adminStrings.broadcastsItemsMore(itemsView.hiddenCount)}
												</span>
											{/if}
										</div>
									{/if}
									<p class="mt-1 text-[10px] text-muted-foreground">
										{adminStrings.broadcastsStartedAtPrefix}{formatDate(
											row.scheduledStartAt
										)}{#if row.endedAt}
											{adminStrings.broadcastsEndedAtPrefix}{formatDate(row.endedAt)}{/if} · {formatDurationShort(
											row.durationSeconds
										)}
									</p>
								</div>
								<div class="flex shrink-0 items-center gap-1.5">
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="h-7 gap-1 px-2 text-[11px]"
										onclick={() => editBroadcast(row)}
										><Pencil class="h-3 w-3" /> {adminStrings.broadcastsEditBtn}</Button
									>
								</div>
							</div>

							{#if row.kind === 'live'}
								<div class="space-y-1.5 rounded-xl bg-red-500/[0.04] p-2.5">
									<div class="flex justify-between text-[10px] text-muted-foreground">
										<span>{formatDurationShort(elapsed)}{adminStrings.broadcastsElapsedSuffix}</span
										><span
											>{formatDurationShort(
												Math.max(0, row.durationSeconds - elapsed)
											)}{adminStrings.broadcastsRemainingSuffix}</span
										>
									</div>
									<div class="h-1.5 overflow-hidden rounded-full bg-muted">
										<div
											class="h-full bg-red-500 transition-[width]"
											style={`width: ${Math.min(100, (elapsed / Math.max(1, row.durationSeconds)) * 100)}%`}
										></div>
									</div>
								</div>
							{/if}

							<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
								<div class="rounded-lg bg-muted/40 p-2">
									<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
										{#if row.kind === 'live'}<Activity class="h-3 w-3" />
											{adminStrings.broadcastsListeningNow}{:else}<Users class="h-3 w-3" />
											{adminStrings.broadcastsUniqueViewers}{/if}
									</p>
									<p class="text-sm font-bold">
										{row.kind === 'live' ? row.listeners : row.uniqueViewers}
									</p>
								</div>
								<div class="rounded-lg bg-muted/40 p-2">
									<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
										<Eye class="h-3 w-3" />
										{adminStrings.broadcastsViewsLabel}
									</p>
									<p class="text-sm font-bold">{row.views}</p>
								</div>
								<div class="rounded-lg bg-muted/40 p-2">
									<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
										<MessageCircle class="h-3 w-3" />
										{adminStrings.broadcastsMessagesLabel}
									</p>
									<p class="text-sm font-bold">{row.messageCount}</p>
								</div>
								<div class="rounded-lg bg-muted/40 p-2">
									<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
										<Heart class="h-3 w-3" />
										{adminStrings.broadcastsReactionsLabel}
									</p>
									<p class="text-sm font-bold">{row.reactionCount}</p>
								</div>
								<div class="rounded-lg bg-muted/40 p-2">
									<p class="flex items-center gap-1 text-[9px] text-muted-foreground uppercase">
										<ImageIcon class="h-3 w-3" />
										{adminStrings.broadcastsIllustrationsLabel}
									</p>
									<p class="text-sm font-bold">{row.illustrationCount}</p>
								</div>
							</div>

							{#if row.kind === 'live' && row.people.length > 0}
								<div class="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
									<span>{adminStrings.broadcastsPeopleNowPrefix}</span
									>{#each row.people as person (person.id)}<span
											class="rounded-full bg-success-500/10 px-2 py-0.5 font-medium text-success-600"
											>{person.name}</span
										>{/each}
								</div>
							{/if}
							{#if row.viewers.length > 0}
								<details class="text-[10px] text-muted-foreground">
									<summary class="cursor-pointer font-medium" title={viewerNames(row)}
										>{adminStrings.broadcastsWatchedPrefix}{row.uniqueViewers}</summary
									>
									<div
										class="mt-1.5 flex max-h-24 flex-wrap gap-1 overflow-y-auto overscroll-contain"
									>
										{#each row.viewers as viewer (viewer.id)}<span
												class="rounded-full bg-muted px-2 py-0.5">{viewer.name}</span
											>{/each}
									</div>
								</details>
							{/if}

							<div class="flex flex-wrap gap-1.5 pt-1">
								{#if row.kind === 'scheduled'}
									<form method="POST" action="?/startBroadcast" use:enhance>
										<input type="hidden" name="id" value={row.id} /><Button
											type="submit"
											size="sm"
											variant="secondary"
											class="h-7 gap-1 px-2 text-[11px]"
											><Play class="h-3 w-3" /> {adminStrings.broadcastsStartBtn}</Button
										>
									</form>
								{/if}
								{#if row.kind === 'live'}
									<form method="POST" action="?/endBroadcast" use:enhance>
										<input type="hidden" name="id" value={row.id} /><Button
											type="submit"
											size="sm"
											variant="outline"
											class="h-7 gap-1 px-2 text-[11px]"
											><Square class="h-3 w-3" /> {adminStrings.broadcastsEndBtn}</Button
										>
									</form>
								{/if}
								{#if row.kind === 'ended' && row.saveRecording && !row.publishedAt}
									<form method="POST" action="?/publishBroadcast" use:enhance>
										<input type="hidden" name="id" value={row.id} /><Button
											type="submit"
											size="sm"
											class="h-7 gap-1 px-2 text-[11px]"
											><Send class="h-3 w-3" /> {adminStrings.broadcastsPublishBtn}</Button
										>
									</form>
								{/if}
								<Button
									type="button"
									variant="ghost"
									size="sm"
									class="h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-destructive"
									onclick={() => (deleteConfirmId = row.id)}
									><Trash2 class="h-3 w-3" /> {strings.common.delete}</Button
								>
							</div>
						</div>
					</div>
				</article>
			{/each}
			{#if data.pagination.total > data.pagination.pageSize}
				<PaginationBar
					totalItems={data.pagination.total}
					currentPage={data.pagination.page}
					pageSize={data.pagination.pageSize}
					onPageChange={setBroadcastPage}
				/>
			{/if}
		</CardContent>
	</Card>

	<details
		id="broadcast-access"
		class="group rounded-xl border border-border/60 bg-card text-sm shadow-xs ring-1 ring-foreground/10"
	>
		<summary
			class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 select-none"
		>
			<span class="flex items-center gap-2 font-semibold">
				<Eye class="h-4 w-4 text-primary" />
				{adminStrings.broadcastsAccessTitle}
			</span>
			<span class="text-xs text-muted-foreground group-open:hidden">Показать настройки</span>
			<span class="hidden text-xs text-muted-foreground group-open:inline">Свернуть</span>
		</summary>
		<div class="space-y-3 border-t border-border/50 px-4 py-4">
			<div class="flex flex-wrap items-start justify-between gap-2">
				<p class="text-xs text-muted-foreground">{adminStrings.broadcastsAccessDesc}</p>
				<AutosaveStatusPill status={accessStatus} />
			</div>
			<form
				method="POST"
				action="?/saveAccess"
				use:enhance={autosaveEnhance()}
				use:autosave={{
					delay: 600,
					onStatusChange: (status) => {
						accessStatus = status;
					}
				}}
				class="space-y-4"
			>
				<input type="hidden" name="broadcastViewAll" value={broadcastViewAll ? 'true' : 'false'} />
				<input
					type="hidden"
					name="broadcastCreateAll"
					value={broadcastCreateAll ? 'true' : 'false'}
				/>
				<input
					type="hidden"
					name="broadcastCoverUploads"
					value={broadcastCoverUploads ? 'true' : 'false'}
				/>
				<label class="flex items-start justify-between gap-4">
					<span>
						<span class="block text-sm font-medium">{adminStrings.broadcastsViewAllLabel}</span>
						<span class="mt-0.5 block text-xs text-muted-foreground"
							>{adminStrings.broadcastsViewAllDesc}</span
						>
					</span>
					<Switch
						bind:checked={broadcastViewAll}
						aria-label={adminStrings.broadcastsViewAllLabel}
					/>
				</label>
				<label class="flex items-start justify-between gap-4">
					<span>
						<span class="block text-sm font-medium">{adminStrings.broadcastsCreateAllLabel}</span>
						<span class="mt-0.5 block text-xs text-muted-foreground"
							>{adminStrings.broadcastsCreateAllDesc}</span
						>
					</span>
					<Switch
						bind:checked={broadcastCreateAll}
						aria-label={adminStrings.broadcastsCreateAllLabel}
					/>
				</label>
				<label class="flex items-start justify-between gap-4">
					<span>
						<span class="block text-sm font-medium">{adminStrings.broadcastsCoverUploadsLabel}</span
						>
						<span class="mt-0.5 block text-xs text-muted-foreground"
							>{adminStrings.broadcastsCoverUploadsDesc}</span
						>
					</span>
					<Switch
						bind:checked={broadcastCoverUploads}
						aria-label={adminStrings.broadcastsCoverUploadsLabel}
					/>
				</label>
			</form>
		</div>
	</details>
</div>

<form bind:this={deleteFormEl} method="POST" action="?/deleteBroadcast" use:enhance class="hidden">
	<input type="hidden" name="id" value={deleteConfirmId ?? ''} />
</form>

<ConfirmModal
	bind:open={confirmDiscardOpen}
	title="Есть несохранённые изменения"
	description="Закрыть редактор трансляции без сохранения изменений?"
	confirmLabel="Продолжить без сохранения"
	cancelLabel="Вернуться к редактированию"
	destructive={true}
	onConfirm={() => {
		confirmDiscardOpen = false;
		editorDirty = false;
		const fn = pendingDiscardAction;
		pendingDiscardAction = null;
		fn?.();
	}}
	onCancel={() => {
		confirmDiscardOpen = false;
		pendingDiscardAction = null;
	}}
/>

<ConfirmModal
	open={Boolean(deleteConfirmId)}
	title="Удалить трансляцию?"
	description="Трансляция, её сообщения и статистика будут удалены без возможности восстановления."
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	destructive={true}
	onConfirm={() => {
		deleteFormEl?.requestSubmit();
		deleteConfirmId = null;
	}}
	onCancel={() => (deleteConfirmId = null)}
/>
