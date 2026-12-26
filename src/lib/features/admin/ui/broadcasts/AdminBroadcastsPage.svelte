<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminStrings, adminTitle, strings } from '$lib/shared/constants';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { Button } from '$lib/shared/ui/button';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import { ArrowLeft, Plus, Radio, RefreshCw } from '@lucide/svelte';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';
	import BroadcastCreateFlow from '$lib/features/broadcasts/ui/BroadcastCreateFlow.svelte';
	import {
		AdminBroadcastEditorCard,
		AdminBroadcastsAccessCard,
		AdminBroadcastsListCard,
		AdminBroadcastsStats,
		AdminBroadcastsToolbar,
		broadcastFormError,
		parseBroadcastFilter,
		withBroadcastFilter,
		withBroadcastPage,
		withBroadcastSearch,
		type BroadcastFilter,
		type BroadcastListRow
	} from './broadcast-parts';

	let { data }: { data: AdminBroadcastsPageData } = $props();

	let editorDirty = $state(false);
	let submitting = $state(false);
	let confirmDiscardOpen = $state(false);
	let pendingDiscardAction: (() => void) | null = null;
	let deleteConfirmId = $state<string | null>(null);
	let deleteFormEl = $state<HTMLFormElement | null>(null);

	// The server applies the status filter before pagination; the URL is the single source.
	const activeFilter = $derived(parseBroadcastFilter(data.filter));
	const formError = $derived(broadcastFormError(page.form));
	const creating = $derived(page.url.searchParams.get('create') === '1');
	const editingId = $derived(page.url.searchParams.get('edit'));
	const editingRow = $derived(
		editingId ? (data.broadcasts.find((row) => row.id === editingId) ?? null) : null
	);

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

	function resetEditor() {
		editorDirty = false;
		if (editingId && typeof window !== 'undefined') {
			const url = new URL(window.location.href);
			url.searchParams.delete('edit');
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- dynamic query edit route
			void goto(resolve('/admin/broadcasts') + url.search + url.hash, { noScroll: true });
		}
	}

	function guardDirty(action: () => void) {
		if (editingRow && editorDirty && !submitting) {
			pendingDiscardAction = action;
			confirmDiscardOpen = true;
			return;
		}
		action();
	}

	function editBroadcast(row: BroadcastListRow) {
		guardDirty(() => {
			editorDirty = false;
			if (typeof window === 'undefined') return;
			const url = new URL(window.location.href);
			url.searchParams.delete('create');
			url.searchParams.delete('step');
			url.searchParams.set('edit', row.id);
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- dynamic query edit route
			void goto(resolve('/admin/broadcasts') + url.search + url.hash, {
				noScroll: true,
				keepFocus: true
			});
		});
	}

	function closeEditor() {
		guardDirty(resetEditor);
	}
</script>

<svelte:head
	><title
		>{adminTitle(creating ? adminStrings.broadcastsNewBtn : adminStrings.broadcastsTitle)}</title
	></svelte:head
>

{#if creating}
	<div class="space-y-6">
		<a
			href={resolve('/admin/broadcasts')}
			class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			{adminStrings.broadcastsBackToList}
		</a>
		<PageHeader
			title={adminStrings.broadcastsNewBtn}
			icon={Radio}
			class="[&_h1]:text-4xl [&_h1]:font-extrabold [&_h1]:tracking-[-0.045em] md:[&_h1]:text-5xl"
		/>
		<BroadcastCreateFlow
			data={data.createData}
			mode="admin"
			open={creating}
			onClose={() => void goto(resolve('/admin/broadcasts'))}
		/>
	</div>
{:else}
	<div class="space-y-6">
		<PageHeader
			title={adminStrings.broadcastsTitle}
			icon={Radio}
			class="rounded-[1.75rem] border border-border/70 bg-card px-5 py-5 md:px-8 md:py-6 [&_h1]:text-[clamp(2.375rem,4vw,3.25rem)] [&_h1]:leading-[0.98] [&_h1]:font-extrabold [&_h1]:tracking-[-0.045em]"
		>
			<form method="POST" action="?/syncBroadcasts" use:enhance>
				<Button type="submit" size="sm" variant="outline" class="gap-1.5">
					<RefreshCw class="h-4 w-4" /> Обновить статусы
				</Button>
			</form>
			<Button
				size="sm"
				class="gap-1.5"
				href={`${resolve('/admin/broadcasts')}?create=1&step=details`}
			>
				<Plus class="h-4 w-4" />
				{adminStrings.broadcastsNewBtn}
			</Button>
		</PageHeader>
		<AdminBroadcastsStats stats={data.stats} />
		<AdminBroadcastsToolbar
			searchQuery={data.searchQuery}
			{activeFilter}
			stats={data.stats}
			onSearch={setBroadcastSearch}
			onClear={() => setBroadcastSearch('')}
			onFilter={setBroadcastFilter}
		/>

		{#if editingRow}
			{#key editingRow.id}
				<AdminBroadcastEditorCard
					row={editingRow}
					library={data.library}
					{formError}
					bind:dirty={editorDirty}
					bind:submitting
					onClose={closeEditor}
				/>
			{/key}
		{/if}

		<AdminBroadcastsListCard
			broadcasts={data.broadcasts}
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

		<AdminBroadcastsAccessCard settings={data.featureSettings} />
	</div>
{/if}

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
