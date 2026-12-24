<script lang="ts">
	import { ArrowUpDown, LayoutGrid, List as ListIcon } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import * as Select from '$lib/shared/ui/select';
	import { bookVolumesSortLabel, type BookVolumesSort, type BookVolumesView } from './book-page';

	interface Props {
		title: string;
		sortMode?: BookVolumesSort;
		viewMode?: BookVolumesView;
	}

	let { title, sortMode = $bindable('order'), viewMode = $bindable('grid') }: Props = $props();

	const viewOptions = [
		{ value: 'grid' as const, label: strings.books.viewGridAria, icon: LayoutGrid },
		{ value: 'list' as const, label: strings.books.viewListAria, icon: ListIcon }
	];
</script>

<div class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
	<div>
		<h1 class="type-page-title">
			{title}
		</h1>
	</div>

	<div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
		<Select.Root type="single" bind:value={sortMode}>
			<Select.Trigger
				aria-label={strings.books.sortVolumesAria}
				class="h-10 min-w-44 rounded-lg border-border/50 bg-muted/50 px-3 text-sm text-foreground"
			>
				<span class="flex items-center gap-2">
					<ArrowUpDown class="h-4 w-4 text-muted-foreground" />
					<span>{bookVolumesSortLabel(sortMode)}</span>
				</span>
			</Select.Trigger>
			<Select.Content>
				<Select.Item value="order" label={strings.books.sortOrder} />
				<Select.Item value="new" label={strings.books.sortNew} />
				<Select.Item value="title" label={strings.books.sortTitle} />
			</Select.Content>
		</Select.Root>

		<div class="flex items-center gap-1 rounded-lg border border-border/50 bg-muted/50 p-1">
			{#each viewOptions as option (option.value)}
				{@const Icon = option.icon}
				<button
					type="button"
					class="flex h-11 w-11 items-center justify-center rounded-md transition-colors {viewMode ===
					option.value
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => (viewMode = option.value)}
					aria-pressed={viewMode === option.value}
					aria-label={option.label}
				>
					<Icon class="h-5 w-5" />
				</button>
			{/each}
		</div>
	</div>
</div>
