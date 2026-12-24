<script lang="ts">
	import {
		Check,
		CheckCheck,
		ChevronDown,
		EllipsisVertical,
		LoaderCircle,
		Settings2,
		Trash2
	} from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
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

	function handleFilterChange(event: Event & { currentTarget: HTMLSelectElement }) {
		onFilterChange(notificationFilterFromValue(event.currentTarget.value));
	}

	function closeActionsMenu() {
		if (actionsMenuEl) actionsMenuEl.open = false;
	}
</script>

<div class="mb-4 flex flex-wrap items-center gap-2">
	<label class="relative inline-flex items-center">
		<select
			value={isReadFilter ? 'read' : 'unread'}
			onchange={handleFilterChange}
			aria-label="Фильтр уведомлений по прочтению"
			class="h-9 cursor-pointer appearance-none rounded-full border border-border/60 bg-background/60 pr-9 pl-4 text-xs font-medium text-foreground transition outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
		>
			<option value="unread">{strings.notifications.newFilter}</option>
			<option value="read">{strings.notifications.readFilter}</option>
		</select>
		<ChevronDown class="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-foreground" />
	</label>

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
			>
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-muted disabled:opacity-40"
					onclick={() => {
						closeActionsMenu();
						onMarkAllRead();
					}}
					disabled={marking || unreadCount === 0}
				>
					<CheckCheck class="h-4 w-4" />
					{strings.notifications.markAllRead}
				</button>
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-muted"
					onclick={() => {
						closeActionsMenu();
						onOpenSettings();
					}}
				>
					<Settings2 class="h-4 w-4" />
					{strings.notifications.settingsLink}
				</button>
			</div>
		</details>
	</div>
</div>
