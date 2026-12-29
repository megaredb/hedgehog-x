<script lang="ts">
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import type { UserNotification } from '$lib/shared/types';
	import NotificationItem from './NotificationItem.svelte';

	let {
		items,
		selectedIds,
		allSelected,
		total,
		page,
		pageSize,
		onToggleItem,
		onToggleAll,
		onOpenItem,
		onPageChange
	}: {
		items: UserNotification[];
		selectedIds: string[];
		allSelected: boolean;
		total: number;
		page: number;
		pageSize: number;
		onToggleItem: (id: string, checked: boolean) => void;
		onToggleAll: (checked: boolean) => void;
		onOpenItem: (event: MouseEvent, item: UserNotification) => void;
		onPageChange: (page: number) => void;
	} = $props();
</script>

<ul class="space-y-2" data-slot="notifications-list">
	{#each items as item (item.id)}
		<NotificationItem
			{item}
			selected={selectedIds.includes(item.id)}
			onToggleSelected={onToggleItem}
			onOpen={onOpenItem}
		/>
	{/each}
</ul>

<div class="mt-2 flex items-center justify-between gap-3">
	<label class="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
		<input
			type="checkbox"
			class="h-4 w-4 cursor-pointer accent-primary"
			checked={allSelected}
			onchange={(event) => onToggleAll(event.currentTarget.checked)}
		/>
		<span>{allSelected ? 'Снять выбор со страницы' : 'Выбрать все на странице'}</span>
	</label>
</div>

{#if total > pageSize}
	<PaginationBar totalItems={total} {page} {pageSize} {onPageChange} />
{/if}
