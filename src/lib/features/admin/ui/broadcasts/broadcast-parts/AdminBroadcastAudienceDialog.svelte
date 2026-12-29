<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { Search } from '$lib/shared/ui/search';
	import { Tabs } from '$lib/shared/ui/tabs';
	import { SortSelect } from '$lib/shared/ui/select-field';
	import type { BroadcastListRow } from './admin-broadcasts';

	type AudienceFilter = 'all' | 'listening' | 'viewed';
	type AudienceSort = 'name-asc' | 'name-desc';

	let { row, open = $bindable(false) }: { row: BroadcastListRow; open?: boolean } = $props();
	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	let query = $state('');
	let filter = $state<AudienceFilter>('all');
	let sort = $state<AudienceSort>('name-asc');

	const entries = $derived.by(() => {
		const entries: Array<{
			id: string;
			name: string;
			listening: boolean;
			viewed: boolean;
		}> = [];
		for (const viewer of row.viewers) {
			entries.push({ ...viewer, listening: false, viewed: true });
		}
		for (const person of row.people) {
			const existing = entries.find((item) => item.id === person.id);
			if (existing) existing.listening = true;
			else entries.push({ ...person, listening: true, viewed: false });
		}
		return entries.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
	});

	const filterItems = $derived([
		{ value: 'all' as const, label: `Все · ${entries.length}` },
		{
			value: 'listening' as const,
			label: `Слушают сейчас · ${entries.filter((item) => item.listening).length}`
		},
		{
			value: 'viewed' as const,
			label: `Смотрели · ${entries.filter((item) => item.viewed).length}`
		}
	]);

	const sortOptions = [
		{ value: 'name-asc', label: 'По имени А–Я' },
		{ value: 'name-desc', label: 'По имени Я–А' }
	];

	const visible = $derived.by(() => {
		const needle = query.trim().toLowerCase();
		const result = entries.filter((entry) => {
			if (filter === 'listening' && !entry.listening) return false;
			if (filter === 'viewed' && !entry.viewed) return false;
			return !needle || entry.name.toLowerCase().includes(needle);
		});
		return sort === 'name-desc' ? [...result].reverse() : result;
	});

	function selectSort(value: string) {
		if (value === 'name-desc') sort = 'name-desc';
		else sort = 'name-asc';
	}
</script>

{#snippet audienceBody()}
	<div class="flex min-h-0 flex-col gap-3 p-4 sm:p-5">
		<Search
			class="w-full"
			value={query}
			onValueChange={(value) => (query = value)}
			placeholder="Поиск по имени"
			ariaLabel="Поиск пользователей трансляции"
			maxlength={80}
			clearable={false}
		/>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<Tabs
				items={filterItems}
				value={filter}
				onValueChange={(value) => (filter = value as AudienceFilter)}
				ariaLabel="Фильтр пользователей"
			/>
			<SortSelect
				value={sort}
				options={sortOptions}
				ariaLabel="Сортировка пользователей"
				onValueChange={selectSort}
			/>
		</div>
		<div class="max-h-[min(50dvh,420px)] min-h-0 overflow-y-auto overscroll-contain">
			{#if visible.length === 0}
				<p class="py-8 text-center text-xs text-muted-foreground">Пользователей не найдено</p>
			{:else}
				<ul class="divide-y divide-border/50">
					{#each visible as entry (entry.id)}
						<li class="flex items-center justify-between gap-3 py-2 text-sm">
							<span class="min-w-0 truncate">{entry.name}</span>
							<span class="shrink-0 text-[11px] text-muted-foreground">
								{entry.listening ? 'Слушает сейчас' : 'Смотрел'}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
{/snippet}

{#if compact}
	<BottomDrawer
		{open}
		title="Пользователи трансляции"
		description={row.title}
		onCloseRequest={() => (open = false)}
		onResizeClose={() => (open = false)}
	>
		{@render audienceBody()}
	</BottomDrawer>
{:else}
	<BaseModal
		bind:open
		contentClass="w-[min(560px,calc(100vw-28px))] sm:w-[min(560px,calc(100vw-28px))] max-w-[calc(100vw-28px)] gap-0 sm:gap-0 p-0 sm:p-0"
		bodyClass="modal-body flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
	>
		{#snippet header()}
			<Dialog.Header
				class="shrink-0 gap-1 border-b border-border/60 px-5 py-4 pr-12 text-left sm:px-6"
			>
				<Dialog.Title class="text-lg font-bold sm:text-xl">Пользователи трансляции</Dialog.Title>
				<Dialog.Description class="line-clamp-1 text-xs text-muted-foreground">
					{row.title}
				</Dialog.Description>
			</Dialog.Header>
		{/snippet}

		{@render audienceBody()}
	</BaseModal>
{/if}
