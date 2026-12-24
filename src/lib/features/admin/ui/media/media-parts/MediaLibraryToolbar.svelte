<script lang="ts">
	import { LayoutGrid, List, RefreshCw, Search } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { cn } from '$lib/shared/lib/utils';
	import type { MediaType } from '$lib/shared/types';
	import { MEDIA_TYPE_OPTIONS, folderLabel, type MediaViewMode } from './media-library';

	interface Props {
		search: string;
		activeType: MediaType | 'all';
		activeFolder: string;
		folders: string[];
		unusedOnly: boolean;
		viewMode: MediaViewMode;
		lockedType: MediaType | null;
		syncing: boolean;
		isFullAdmin: boolean;
		onsearch: (value: string) => void;
		ontypechange: (value: MediaType | 'all') => void;
		onfolderchange: (value: string) => void;
		onunusedtoggle: () => void;
		onviewchange: (mode: MediaViewMode) => void;
		onsync: () => void;
	}

	let {
		search,
		activeType,
		activeFolder,
		folders,
		unusedOnly,
		viewMode,
		lockedType,
		syncing,
		isFullAdmin,
		onsearch,
		ontypechange,
		onfolderchange,
		onunusedtoggle,
		onviewchange,
		onsync
	}: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
	<div class="relative min-w-50 flex-1">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			class="h-8 pl-8 text-xs"
			placeholder="Поиск по имени, тегам, alt или ключу…"
			value={search}
			oninput={(event) => onsearch((event.currentTarget as HTMLInputElement).value)}
		/>
	</div>

	{#if !lockedType}
		<select
			class="h-8 rounded-md border border-input bg-background px-2 text-xs"
			aria-label="Фильтр по типу файла"
			value={activeType}
			onchange={(event) =>
				ontypechange((event.currentTarget as HTMLSelectElement).value as MediaType | 'all')}
		>
			{#each MEDIA_TYPE_OPTIONS as opt (opt.value)}
				<option value={opt.value}>{opt.label}</option>
			{/each}
		</select>
	{/if}

	<select
		class="h-8 rounded-md border border-input bg-background px-2 text-xs"
		aria-label="Фильтр по папке"
		value={activeFolder}
		onchange={(event) => onfolderchange((event.currentTarget as HTMLSelectElement).value)}
	>
		<option value="">Все папки</option>
		{#each folders as f (f)}
			<option value={f}>{folderLabel(f)} ({f}/)</option>
		{/each}
	</select>

	<Button
		type="button"
		variant={unusedOnly ? 'default' : 'outline'}
		size="sm"
		class="h-8 text-xs"
		onclick={onunusedtoggle}
	>
		Неиспользуемые
	</Button>

	<div class="flex items-center overflow-hidden rounded-md border border-input">
		<Button
			type="button"
			variant={viewMode === 'masonry' ? 'secondary' : 'ghost'}
			size="icon-xs"
			class="h-8 w-8 rounded-none"
			title="Коллаж (Masonry)"
			onclick={() => onviewchange('masonry')}
		>
			<LayoutGrid class="h-3.5 w-3.5" />
		</Button>
		<Button
			type="button"
			variant={viewMode === 'list' ? 'secondary' : 'ghost'}
			size="icon-xs"
			class="h-8 w-8 rounded-none"
			title="Список"
			onclick={() => onviewchange('list')}
		>
			<List class="h-3.5 w-3.5" />
		</Button>
	</div>

	{#if isFullAdmin}
		<Button
			type="button"
			variant="outline"
			size="sm"
			class="h-8 gap-1.5 text-xs"
			disabled={syncing}
			onclick={onsync}
			title="Проиндексировать объекты R2 в базу данных"
		>
			<RefreshCw class={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
			<span class="hidden sm:inline">{syncing ? 'Синхронизация…' : 'Синхронизировать R2'}</span>
		</Button>
	{/if}
</div>
