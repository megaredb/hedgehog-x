<script lang="ts">
	import {
		Check,
		CheckCheck,
		EllipsisVertical,
		LoaderCircle,
		Settings2,
		Trash2
	} from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { FilterSelect } from '$lib/shared/ui/select-field';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { notificationFilterFromValue } from './notifications-view';

	let {
		isReadFilter,
		selectedCount,
		unreadCount,
		marking,
		deleting,
		onFilterChange,
		onMarkSelected,
		onDeleteSelected,
		onMarkAllRead,
		onOpenSettings
	}: {
		isReadFilter: boolean;
		selectedCount: number;
		unreadCount: number;
		marking: boolean;
		deleting: boolean;
		onFilterChange: (filter: 'read' | 'unread') => void;
		onMarkSelected: () => void;
		onDeleteSelected: () => void;
		onMarkAllRead: () => void;
		onOpenSettings: () => void;
	} = $props();

	let actionsMenuEl = $state<HTMLDetailsElement | null>(null);
	let compact = $state(false);
	let actionsDrawerOpen = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => {
			compact = next;
			if (!next) actionsDrawerOpen = false;
			if (next && actionsMenuEl) actionsMenuEl.open = false;
		});
	});

	const filterOptions = [
		{ value: 'unread', label: strings.notifications.newFilter },
		{ value: 'read', label: strings.notifications.readFilter }
	];

	function handleFilterChange(value: string) {
		onFilterChange(notificationFilterFromValue(value));
	}

	function closeActionsMenu() {
		if (actionsMenuEl) actionsMenuEl.open = false;
		actionsDrawerOpen = false;
	}
</script>

<div class="mb-4 flex flex-wrap items-center gap-2">
	<FilterSelect
		value={isReadFilter ? 'read' : 'unread'}
		options={filterOptions}
		ariaLabel="Фильтр уведомлений по прочтению"
		onValueChange={handleFilterChange}
	/>

	{#if selectedCount > 0}
		<span class="text-xs text-muted-foreground"
			>{strings.notifications.selectedCount(selectedCount)}</span
		>
	{/if}

	<div class="ml-auto flex items-center gap-1">
		<button
			type="button"
			class="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition hover:brightness-110 disabled:opacity-40"
			aria-label={strings.notifications.markSelectedRead}
			title={strings.notifications.markSelectedRead}
			onclick={onMarkSelected}
			disabled={marking || selectedCount === 0}
		>
			{#if marking}
				<LoaderCircle class="h-4 w-4 animate-spin" />
			{:else}
				<Check class="h-4 w-4" />
			{/if}
		</button>
		<button
			type="button"
			class="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-35"
			aria-label={strings.notifications.deleteSelected}
			title={strings.notifications.deleteSelected}
			onclick={onDeleteSelected}
			disabled={selectedCount === 0 || deleting}
		>
			<Trash2 class="h-4 w-4" />
		</button>
		{#snippet actionItems(large: boolean)}
			<button
				type="button"
				class={large
					? 'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium transition hover:bg-muted disabled:opacity-40'
					: 'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-muted disabled:opacity-40'}
				onclick={() => {
					closeActionsMenu();
					onMarkAllRead();
				}}
				disabled={marking || unreadCount === 0}
			>
				<CheckCheck class={large ? 'h-4 w-4' : 'h-4 w-4'} />
				{strings.notifications.markAllRead}
			</button>
			<button
				type="button"
				class={large
					? 'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium transition hover:bg-muted'
					: 'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-muted'}
				onclick={() => {
					closeActionsMenu();
					onOpenSettings();
				}}
			>
				<Settings2 class="h-4 w-4" />
				{strings.notifications.settingsLink}
			</button>
		{/snippet}

		{#if compact}
			<button
				type="button"
				class="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
				aria-label={strings.notifications.actionsMenu}
				title={strings.notifications.actionsMenu}
				aria-haspopup="dialog"
				aria-expanded={actionsDrawerOpen}
				onclick={() => (actionsDrawerOpen = true)}
			>
				<EllipsisVertical class="h-4 w-4" />
			</button>
			<BottomDrawer
				open={actionsDrawerOpen}
				title={strings.notifications.actionsMenu}
				onCloseRequest={() => (actionsDrawerOpen = false)}
				onResizeClose={() => (actionsDrawerOpen = false)}
			>
				<div class="grid gap-1.5" role="menu" aria-label={strings.notifications.actionsMenu}>
					{@render actionItems(true)}
				</div>
			</BottomDrawer>
		{:else}
			<details bind:this={actionsMenuEl} class="relative">
				<summary
					class="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden"
					aria-label={strings.notifications.actionsMenu}
					title={strings.notifications.actionsMenu}
				>
					<EllipsisVertical class="h-4 w-4" />
				</summary>
				<div
					class="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-border/60 bg-popover p-1.5 text-popover-foreground shadow-2xl"
					role="menu"
					aria-label={strings.notifications.actionsMenu}
				>
					{@render actionItems(false)}
				</div>
			</details>
		{/if}
	</div>
</div>
