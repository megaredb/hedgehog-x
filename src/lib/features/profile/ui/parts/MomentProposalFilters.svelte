<script lang="ts">
	import { untrack } from 'svelte';
	import { Search } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import { strings } from '$lib/shared/constants';
	import {
		MOMENT_PROPOSAL_PAGE_SIZES,
		hasActiveMomentProposalFilters,
		isInvalidMomentProposalDateRange,
		type MomentProposalsQuery
	} from '$lib/entities/moment';
	import { buildMomentProposalFilterSearch } from './profile-moments-view';

	interface Props {
		query: MomentProposalsQuery;
		/** Receives the built query string (without the leading question mark). */
		onSubmit: (search: string) => void;
	}

	let { query, onSubmit }: Props = $props();

	const SELECT_CLASS =
		'h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs';

	let filtersForm = $state<HTMLFormElement | null>(null);
	let createdFrom = $state(untrack(() => query.createdFrom ?? ''));
	let createdTo = $state(untrack(() => query.createdTo ?? ''));

	$effect(() => {
		createdFrom = query.createdFrom ?? '';
		createdTo = query.createdTo ?? '';
	});

	const hasActiveFilters = $derived(hasActiveMomentProposalFilters(query));
	const invalidDateRange = $derived(isInvalidMomentProposalDateRange(query));

	function submitFilters(event: Event) {
		const target = event.currentTarget as HTMLInputElement | HTMLSelectElement;
		target.form?.requestSubmit();
	}

	function handleFiltersSubmit(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const formData = new FormData(form);
		onSubmit(
			buildMomentProposalFilterSearch({
				q: String(formData.get('q') ?? ''),
				status: String(formData.get('status') ?? ''),
				action: String(formData.get('action') ?? ''),
				sort: String(formData.get('sort') ?? ''),
				pageSize: String(formData.get('pageSize') ?? ''),
				createdFrom,
				createdTo
			})
		);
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

<section class="mt-6 rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-6">
	<form bind:this={filtersForm} method="GET" onsubmit={handleFiltersSubmit} class="space-y-3">
		<div>
			<label for="proposals-search" class="mb-1.5 block text-xs font-medium text-muted-foreground">
				{strings.profileMoments.searchLabel}
			</label>
			<div class="relative">
				<Search
					class="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
				/>
				<Input
					id="proposals-search"
					name="q"
					value={query.q}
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
					value={query.status}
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
					value={query.action}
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
					value={query.sort}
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
					value={String(query.pageSize)}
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
			class="mt-3 rounded-lg border border-warning-500/30 bg-warning-500/10 px-3 py-2 text-xs text-warning-700 dark:text-warning-300"
			role="alert"
		>
			{strings.profileMoments.invalidRange}
		</p>
	{/if}
</section>
