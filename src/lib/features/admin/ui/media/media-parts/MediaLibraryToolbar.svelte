<script lang="ts">
	import { LayoutGrid, List, RefreshCw, Search } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { FilterSelect } from '$lib/shared/ui/select-field';
	import { ViewModeSwitch } from '$lib/shared/ui/view-mode-switch';
	import { Switch } from '$lib/shared/ui/switch';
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

	const typeOptions = MEDIA_TYPE_OPTIONS.map((option) => ({
		value: option.value,
		label: option.label
	}));
	const folderOptions = $derived([
		{ value: '', label: 'Все папки' },
		...folders.map((folder) => ({
			value: folder,
			label: `${folderLabel(folder)} (${folder}/)`
		}))
	]);
	const viewOptions = [
		{ value: 'masonry' as const, label: 'Коллаж (Masonry)', icon: LayoutGrid },
		{ value: 'list' as const, label: 'Список', icon: List }
	];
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
		<FilterSelect
			ariaLabel="Фильтр по типу файла"
			value={activeType}
			options={typeOptions}
			onValueChange={(value) => {
				if (value !== activeType) ontypechange(value as MediaType | 'all');
			}}
		/>
	{/if}

	<FilterSelect
		ariaLabel="Фильтр по папке"
		value={activeFolder}
		options={folderOptions}
		onValueChange={(value) => {
			if (value !== activeFolder) onfolderchange(value);
		}}
	/>

	<label
		for="media-unused-only"
		class="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground"
	>
		<Switch
			id="media-unused-only"
			checked={unusedOnly}
			onCheckedChange={() => onunusedtoggle()}
			aria-label="Показывать только неиспользуемые файлы"
		/>
		Неиспользуемые
	</label>

	<ViewModeSwitch
		items={viewOptions}
		value={viewMode}
		onValueChange={onviewchange}
		ariaLabel="Вид отображения медиафайлов"
	/>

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
