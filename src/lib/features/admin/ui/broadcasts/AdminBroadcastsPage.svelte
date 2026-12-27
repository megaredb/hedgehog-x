<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminStrings, adminTitle, strings } from '$lib/shared/constants';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { Button } from '$lib/shared/ui/button';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import { ArrowLeft, LayoutGrid, List as ListIcon, Plus, Radio } from '@lucide/svelte';
	import { ViewModeSwitch } from '$lib/shared/ui/view-mode-switch';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';
	import BroadcastCreateEditFlow from '$lib/features/broadcasts/ui/BroadcastCreateEditFlow.svelte';
	import {
		AdminBroadcastsAccessCard,
		AdminBroadcastsListCard,
		AdminBroadcastsStats,
		AdminBroadcastsToolbar,
		parseBroadcastFilter,
		withBroadcastFilter,
		withBroadcastPage,
		withBroadcastSearch,
		type BroadcastFilter,
		type BroadcastListRow
	} from './broadcast-parts';

	let { data }: { data: AdminBroadcastsPageData } = $props();

	const ADMIN_BROADCAST_VIEW_KEY = 'admin-broadcast-view-mode';
	type BroadcastViewMode = 'list' | 'grid';
	let viewMode = $state<BroadcastViewMode>('list');
	const viewOptions = [
		{ value: 'grid' as const, label: strings.books.viewGridAria, icon: LayoutGrid },
		{ value: 'list' as const, label: strings.books.viewListAria, icon: ListIcon }
	];

	onMount(() => {
		try {
			const saved = localStorage.getItem(ADMIN_BROADCAST_VIEW_KEY);
			if (saved === 'grid' || saved === 'list') viewMode = saved;
		} catch {
			// Storage may be unavailable in private mode.
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(ADMIN_BROADCAST_VIEW_KEY, viewMode);
		} catch {
			// Ignore storage errors.
		}
	});

	let deleteConfirmId = $state<string | null>(null);
	let deleteFormEl = $state<HTMLFormElement | null>(null);

	// The server applies the status filter before pagination; the URL is the single source.
	const activeFilter = $derived(parseBroadcastFilter(data.filter));
	const creating = $derived(page.url.searchParams.get('create') === '1');
	const editingId = $derived(page.url.searchParams.get('edit'));
	const editingFlow = $derived(creating || Boolean(editingId));

	function navigateBroadcasts(query: string) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved base + query string
		void goto(resolve('/admin/broadcasts') + (query ? `?${query}` : '') + page.url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}

	function setBroadcastFilter(value: BroadcastFilter) {
		navigateBroadcasts(withBroadcastFilter(page.url.search, value));
	}

	function setBroadcastSearch(raw: string) {
		navigateBroadcasts(withBroadcastSearch(page.url.search, raw));
	}

	function setBroadcastPage(nextPage: number) {
		navigateBroadcasts(withBroadcastPage(page.url.search, nextPage));
	}

	function editBroadcast(row: BroadcastListRow) {
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.delete('create');
		url.searchParams.delete('step');
		url.searchParams.set('edit', row.id);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query edit route
		void goto(resolve('/admin/broadcasts') + url.search + url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}
</script>

<svelte:head
	><title
		>{adminTitle(
			editingFlow
				? editingId
					? adminStrings.broadcastsEditTitle
					: adminStrings.broadcastsNewBtn
				: adminStrings.broadcastsTitle
		)}</title
	></svelte:head
>

{#if editingFlow}
	<div class="space-y-6">
		<a
			href={resolve('/admin/broadcasts')}
			class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			{adminStrings.broadcastsBackToList}
		</a>
		<PageHeader
			title={editingId ? adminStrings.broadcastsEditTitle : adminStrings.broadcastsNewBtn}
			icon={Radio}
			class="[&_h1]:text-4xl [&_h1]:font-extrabold [&_h1]:tracking-[-0.045em] md:[&_h1]:text-5xl"
		/>
		<BroadcastCreateEditFlow
			data={data.createData}
			mode="admin"
			open={editingFlow}
			onClose={() => void goto(resolve('/admin/broadcasts'))}
		/>
	</div>
{:else}
	<div class="space-y-5">
		<div class="flex flex-col gap-2 xl:flex-row xl:items-stretch">
			<div class="min-w-0 xl:flex-1">
				<AdminBroadcastsAccessCard settings={data.featureSettings} />
			</div>
			<div class="min-w-0">
				<AdminBroadcastsStats stats={data.stats} />
			</div>
		</div>
		<AdminBroadcastsToolbar
			searchQuery={data.searchQuery}
			{activeFilter}
			stats={data.stats}
			onSearch={setBroadcastSearch}
			onClear={() => setBroadcastSearch('')}
			onFilter={setBroadcastFilter}
		>
			<ViewModeSwitch
				items={viewOptions}
				bind:value={viewMode}
				ariaLabel={strings.books.viewModeAria}
			/>
			<Button
				size="sm"
				class="gap-1.5"
				href={`${resolve('/admin/broadcasts')}?create=1&step=details`}
			>
				<Plus class="h-4 w-4" />
				{adminStrings.broadcastsNewBtn}
			</Button>
		</AdminBroadcastsToolbar>

		<AdminBroadcastsListCard
			broadcasts={data.broadcasts}
			{viewMode}
			searchQuery={data.searchQuery}
			{activeFilter}
			onEdit={editBroadcast}
			onDelete={(row) => (deleteConfirmId = row.id)}
		>
			{#snippet paginationBar()}
				{#if data.pagination.total > data.pagination.pageSize}
					<PaginationBar
						totalItems={data.pagination.total}
						page={data.pagination.page}
						pageSize={data.pagination.pageSize}
						onPageChange={setBroadcastPage}
					/>
				{/if}
			{/snippet}
		</AdminBroadcastsListCard>
	</div>
{/if}

<form bind:this={deleteFormEl} method="POST" action="?/deleteBroadcast" use:enhance class="hidden">
	<input type="hidden" name="id" value={deleteConfirmId ?? ''} />
</form>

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
