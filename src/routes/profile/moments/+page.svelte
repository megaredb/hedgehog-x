<script lang="ts">
	import { untrack } from 'svelte';
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import {
		ArrowLeft,
		Clock,
		ExternalLink,
		Image as ImageIcon,
		MessageSquare,
		Search
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { PaginationBar } from '$lib/components/ui/pagination';
	import { formatDuration, formatMoscowDateTime } from '$lib/utils/time';
	import {
		MOMENT_PROPOSAL_PAGE_SIZES,
		hasActiveMomentProposalFilters,
		isInvalidMomentProposalDateRange
	} from '$lib/moments/proposals-query';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SELECT_CLASS =
		'h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs';

	let filtersForm = $state<HTMLFormElement | null>(null);
	let createdFrom = $state(untrack(() => data.query.createdFrom ?? ''));
	let createdTo = $state(untrack(() => data.query.createdTo ?? ''));

	$effect(() => {
		createdFrom = data.query.createdFrom ?? '';
		createdTo = data.query.createdTo ?? '';
	});

	const hasActiveFilters = $derived(hasActiveMomentProposalFilters(data.query));
	const invalidDateRange = $derived(isInvalidMomentProposalDateRange(data.query));

	function proposalStatusLabel(status: string): string {
		if (status === 'approved') return strings.profile.momentStatusApproved;
		if (status === 'rejected') return strings.profile.momentStatusRejected;
		return strings.profile.momentStatusPending;
	}

	function proposalStatusClass(status: string): string {
		if (status === 'approved') {
			return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
		}
		if (status === 'rejected') {
			return 'border-destructive/30 bg-destructive/10 text-destructive';
		}
		return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
	}

	function actionLabel(action: string): string {
		return action === 'update'
			? strings.profileMoments.actionUpdateBadge
			: strings.profileMoments.actionCreateBadge;
	}

	function submitFilters(event: Event) {
		const target = event.currentTarget as HTMLInputElement | HTMLSelectElement;
		target.form?.requestSubmit();
	}

	function handleFiltersSubmit(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const formData = new FormData(form);
		const params = new SvelteURLSearchParams();
		const q = String(formData.get('q') ?? '').trim();
		if (q) params.set('q', q);
		for (const key of ['status', 'action', 'sort', 'pageSize']) {
			const value = String(formData.get(key) ?? '');
			if (value) params.set(key, value);
		}
		if (createdFrom) params.set('createdFrom', createdFrom);
		if (createdTo) params.set('createdTo', createdTo);
		const query = params.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/profile/moments') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		});
	}

	function goToPage(nextPage: number) {
		const params = new SvelteURLSearchParams(window.location.search);
		if (nextPage <= 1) params.delete('page');
		else params.set('page', String(nextPage));
		const query = params.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/profile/moments') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		});
	}

	function setCreatedFrom(value: string) {
		createdFrom = value;
		filtersForm?.requestSubmit();
	}

	function setCreatedTo(value: string) {
		createdTo = value;
		filtersForm?.requestSubmit();
	}

	function clearCreatedFrom() {
		createdFrom = '';
		filtersForm?.requestSubmit();
	}

	function clearCreatedTo() {
		createdTo = '';
		filtersForm?.requestSubmit();
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.profileMoments.pageTitle)}</title>
	<meta name="description" content={strings.profileMoments.metaDescription} />
</svelte:head>

<div class="layout-content py-6 md:py-10">
	<a
		href={resolve('/profile')}
		class="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
	>
		<ArrowLeft class="size-4" />
		{strings.profileMoments.backToProfile}
	</a>

	<div class="mt-3">
		<h1 class="text-3xl font-bold tracking-tight">{strings.profileMoments.heading}</h1>
		<p class="mt-2 max-w-2xl text-muted-foreground">{strings.profileMoments.subtitle}</p>
	</div>

	<section class="mt-6 rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-6">
		<form bind:this={filtersForm} method="GET" onsubmit={handleFiltersSubmit} class="space-y-3">
			<div>
				<label
					for="proposals-search"
					class="mb-1.5 block text-xs font-medium text-muted-foreground"
				>
					{strings.profileMoments.searchLabel}
				</label>
				<div class="relative">
					<Search
						class="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
					/>
					<Input
						id="proposals-search"
						name="q"
						value={data.query.q}
						placeholder={strings.profileMoments.searchPlaceholder}
						maxlength={120}
						class="pl-8"
					/>
				</div>
			</div>

			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<div class="space-y-1.5">
					<label for="proposals-status" class="block text-xs font-medium text-muted-foreground">
						{strings.profileMoments.statusLabel}
					</label>
					<select
						id="proposals-status"
						name="status"
						value={data.query.status}
						class={SELECT_CLASS}
						onchange={submitFilters}
					>
						<option value="all">{strings.profileMoments.statusAll}</option>
						<option value="pending">{strings.profile.momentStatusPending}</option>
						<option value="approved">{strings.profile.momentStatusApproved}</option>
						<option value="rejected">{strings.profile.momentStatusRejected}</option>
					</select>
				</div>

				<div class="space-y-1.5">
					<label for="proposals-action" class="block text-xs font-medium text-muted-foreground">
						{strings.profileMoments.actionLabel}
					</label>
					<select
						id="proposals-action"
						name="action"
						value={data.query.action}
						class={SELECT_CLASS}
						onchange={submitFilters}
					>
						<option value="all">{strings.profileMoments.actionAll}</option>
						<option value="create">{strings.profileMoments.actionCreate}</option>
						<option value="update">{strings.profileMoments.actionUpdate}</option>
					</select>
				</div>

				<div class="space-y-1.5">
					<label for="proposals-sort" class="block text-xs font-medium text-muted-foreground">
						{strings.profileMoments.sortLabel}
					</label>
					<select
						id="proposals-sort"
						name="sort"
						value={data.query.sort}
						class={SELECT_CLASS}
						onchange={submitFilters}
					>
						<option value="newest">{strings.profileMoments.sortNewest}</option>
						<option value="oldest">{strings.profileMoments.sortOldest}</option>
						<option value="time-asc">{strings.profileMoments.sortTimeAsc}</option>
						<option value="time-desc">{strings.profileMoments.sortTimeDesc}</option>
					</select>
				</div>

				<div class="space-y-1.5">
					<label for="proposals-page-size" class="block text-xs font-medium text-muted-foreground">
						{strings.profileMoments.pageSizeLabel}
					</label>
					<select
						id="proposals-page-size"
						name="pageSize"
						value={String(data.query.pageSize)}
						class={SELECT_CLASS}
						onchange={submitFilters}
					>
						{#each MOMENT_PROPOSAL_PAGE_SIZES as size (size)}
							<option value={String(size)}>{strings.profileMoments.pageSizeOption(size)}</option>
						{/each}
					</select>
				</div>
			</div>

			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
				<div>
					<DateTimePicker
						mode="date"
						label={strings.profileMoments.createdFromLabel}
						value={createdFrom}
						onchange={setCreatedFrom}
					/>
					{#if createdFrom}
						<button
							type="button"
							class="mt-1 text-[11px] font-medium text-primary hover:underline"
							onclick={clearCreatedFrom}
						>
							{strings.profileMoments.clearDate}
						</button>
					{/if}
				</div>
				<div>
					<DateTimePicker
						mode="date"
						label={strings.profileMoments.createdToLabel}
						value={createdTo}
						min={createdFrom || null}
						onchange={setCreatedTo}
					/>
					{#if createdTo}
						<button
							type="button"
							class="mt-1 text-[11px] font-medium text-primary hover:underline"
							onclick={clearCreatedTo}
						>
							{strings.profileMoments.clearDate}
						</button>
					{/if}
				</div>
				<div class="flex flex-wrap items-center gap-2 sm:col-span-2 xl:justify-end">
					<Button type="submit" size="sm" class="gap-1.5">
						<Search class="size-3.5" />
						{strings.profileMoments.applyFilters}
					</Button>
					{#if hasActiveFilters}
						<Button href={resolve('/profile/moments')} variant="outline" size="sm">
							{strings.profileMoments.resetFilters}
						</Button>
					{/if}
				</div>
			</div>
		</form>

		{#if invalidDateRange}
			<p
				class="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
				role="alert"
			>
				{strings.profileMoments.invalidRange}
			</p>
		{/if}
	</section>

	<section class="mt-6">
		{#if data.items.length === 0}
			<div class="rounded-2xl border border-dashed border-border/60 bg-card p-10 text-center">
				<MessageSquare class="mx-auto size-8 text-muted-foreground/60" />
				<p class="mt-3 text-base font-medium">
					{hasActiveFilters
						? strings.profileMoments.noResultsTitle
						: strings.profileMoments.emptyTitle}
				</p>
				<p class="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
					{hasActiveFilters
						? strings.profileMoments.noResultsDescription
						: strings.profile.momentProposalsEmpty}
				</p>
				{#if hasActiveFilters}
					<div class="mt-4 flex justify-center">
						<Button href={resolve('/profile/moments')} variant="outline" size="sm">
							{strings.profileMoments.resetFilters}
						</Button>
					</div>
				{/if}
			</div>
		{:else}
			<div class="flex items-center justify-between gap-3">
				<p class="text-sm text-muted-foreground">
					{strings.profileMoments.foundCount(data.items.length, data.total)}
				</p>
			</div>

			<div class="mt-3 space-y-3">
				{#each data.items as proposal (proposal.id)}
					<article class="rounded-xl border border-border/60 bg-card p-4 shadow-sm">
						<div class="flex flex-col gap-4 sm:flex-row">
							<div class="flex shrink-0 items-start gap-3 sm:block">
								{#if proposal.illustration}
									<div
										class="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-muted sm:h-32 sm:w-24"
										title={proposal.illustration.caption ?? proposal.title}
									>
										<BlurhashImage
											src={proposal.illustration.imageUrl}
											blurhash={proposal.illustration.blurhash}
											alt={proposal.illustration.caption ||
												strings.profileMoments.illustrationAlt(proposal.title)}
											class="h-full w-full"
											loading="lazy"
										/>
									</div>
									{#if proposal.illustration.caption}
										<p
											class="mt-1 w-20 text-[10px] leading-tight break-words text-muted-foreground sm:w-24"
										>
											{proposal.illustration.caption}
										</p>
									{/if}
								{:else}
									<div
										class="flex h-28 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border/60 bg-muted/30 px-1 text-center text-[10px] text-muted-foreground sm:h-32 sm:w-24"
									>
										<ImageIcon class="size-5" />
										{strings.profileMoments.noIllustration}
									</div>
								{/if}
							</div>

							<div class="min-w-0 flex-1">
								<div class="flex flex-wrap items-start justify-between gap-2">
									<div class="min-w-0">
										<p class="text-sm font-medium break-words">
											{proposal.bookTitle} · {proposal.volumeTitle}
										</p>
										<p class="mt-0.5 text-xs text-muted-foreground">
											{strings.profile.momentChapterLabel(
												proposal.chapterNumber,
												proposal.chapterTitle
											)}
										</p>
									</div>
									<div class="flex flex-wrap items-center gap-1.5">
										<span
											class="inline-flex h-6 shrink-0 items-center rounded-full border border-border bg-background/60 px-2 text-xs font-medium text-muted-foreground"
										>
											{actionLabel(proposal.action)}
										</span>
										<span
											class="inline-flex h-6 shrink-0 items-center rounded-full border px-2 text-xs font-medium {proposalStatusClass(
												proposal.status
											)}"
										>
											{proposalStatusLabel(proposal.status)}
										</span>
									</div>
								</div>

								<div class="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
									<span
										class="inline-flex items-center gap-1 rounded-md bg-muted/50 px-1.5 py-0.5 font-mono text-xs text-muted-foreground tabular-nums"
									>
										<Clock class="size-3" />
										{formatDuration(proposal.timestampSeconds)}
									</span>
									<p class="text-sm font-medium break-words">{proposal.title}</p>
								</div>
								{#if proposal.note}
									<p class="mt-1.5 text-sm break-words whitespace-pre-line text-muted-foreground">
										{proposal.note}
									</p>
								{/if}
								{#if proposal.reviewComment}
									<div
										class="mt-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-xs"
									>
										<p class="font-medium text-foreground">
											{strings.profile.momentReviewCommentLabel}
										</p>
										<p class="mt-0.5 break-words whitespace-pre-line text-muted-foreground">
											{proposal.reviewComment}
										</p>
									</div>
								{/if}
								<div
									class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
								>
									<span>
										{strings.profile.momentSubmittedAt(formatMoscowDateTime(proposal.createdAt))}
										{#if proposal.reviewedAt}
											<span class="mx-1">·</span>
											{strings.profile.momentReviewedAt(formatMoscowDateTime(proposal.reviewedAt))}
										{/if}
									</span>
									{#if proposal.href}
										<a
											href={resolve(proposal.href as '/')}
											class="inline-flex items-center gap-1 font-medium text-primary hover:underline"
										>
											{strings.profile.momentOpenLink}
											<ExternalLink class="size-3" />
										</a>
									{/if}
								</div>
							</div>
						</div>
					</article>
				{/each}
			</div>

			{#if data.total > data.query.pageSize}
				<PaginationBar
					totalItems={data.total}
					currentPage={data.page}
					pageSize={data.query.pageSize}
					onPageChange={goToPage}
				/>
			{/if}
		{/if}
	</section>
</div>
