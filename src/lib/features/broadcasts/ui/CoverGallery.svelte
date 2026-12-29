<script lang="ts">
	import { Check, ImageOff, Search } from '@lucide/svelte';
	import { Input } from '$lib/shared/ui/input';
	import { strings } from '$lib/shared/constants';

	export interface CoverGalleryOption {
		url: string;
		label: string;
	}

	interface Props {
		options: CoverGalleryOption[];
		/** Selected cover URL; an empty string means "without cover". */
		value: string;
		onSelect: (url: string) => void;
	}

	let { options, value, onSelect }: Props = $props();

	const PAGE_SIZE = 24;
	let visibleCount = $state(PAGE_SIZE);
	let query = $state('');
	const needle = $derived(query.trim().toLowerCase());
	const filteredOptions = $derived.by(() => {
		if (!needle) return options;
		return options.filter((option) =>
			`${option.label} ${option.url}`.toLowerCase().includes(needle)
		);
	});
	const visibleOptions = $derived(filteredOptions.slice(0, visibleCount));

	let lastOptionsLength = -1;
	let lastQuery = '';

	$effect(() => {
		if (query === lastQuery) return;
		lastQuery = query;
		visibleCount = PAGE_SIZE;
	});

	$effect(() => {
		const count = options.length;
		if (count === lastOptionsLength) return;
		lastOptionsLength = count;
		const selectedIndex = options.findIndex((option) => option.url === value);
		visibleCount = Math.max(PAGE_SIZE, Math.min(count, selectedIndex + 1));
	});

	const tileClass =
		'flex flex-col overflow-hidden rounded-lg border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [content-visibility:auto] [contain-intrinsic-size:auto_120px]';
	const selectedClass = 'border-primary bg-primary/5 ring-1 ring-primary/25';
	const idleClass = 'border-border/60 hover:border-primary/40 hover:bg-muted/30';
</script>

<div class="space-y-1.5">
	<p class="text-[11px] font-semibold text-muted-foreground">
		{strings.broadcasts.formCoverGalleryLabel}
	</p>
	<div class="flex items-center gap-2">
		<div class="relative min-w-0 flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				type="search"
				bind:value={query}
				class="h-8 pr-3 pl-8 text-xs"
				placeholder="Поиск по всем изображениям R2"
				aria-label="Поиск по всем изображениям R2"
			/>
		</div>
		{#if query}
			<button
				type="button"
				class="rounded-md px-2 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/10"
				onclick={() => (query = '')}
			>
				Сбросить
			</button>
		{/if}
	</div>
	<div class="grid grid-cols-2 gap-2 pr-1 sm:grid-cols-3">
		<button
			type="button"
			class="{tileClass} {value ? idleClass : selectedClass}"
			aria-pressed={!value}
			aria-label={strings.broadcasts.formNoCoverOption}
			onclick={() => onSelect('')}
		>
			<span
				class="relative flex aspect-video w-full items-center justify-center bg-muted/40 text-muted-foreground"
			>
				<ImageOff class="h-5 w-5" />
				{#if !value}
					<span
						class="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
					>
						<Check class="h-3 w-3" />
					</span>
				{/if}
			</span>
			<span class="flex min-h-8 items-center px-2 py-1.5 text-[11px] leading-tight font-medium">
				<span class="truncate">{strings.broadcasts.formNoCoverOption}</span>
			</span>
		</button>

		{#each visibleOptions as option (option.url)}
			{@const selected = value === option.url}
			<button
				type="button"
				class="{tileClass} {selected ? selectedClass : idleClass}"
				aria-pressed={selected}
				title={option.label}
				onclick={() => onSelect(option.url)}
			>
				<span
					class="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-muted/40"
				>
					<img src={option.url} alt="" class="h-full w-full object-contain" loading="lazy" />
					{#if selected}
						<span
							class="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
						>
							<Check class="h-3 w-3" />
						</span>
					{/if}
				</span>
				<span class="flex min-h-8 items-center px-2 py-1.5 text-[11px] leading-tight font-medium">
					<span class="truncate">{option.label}</span>
				</span>
			</button>
		{/each}
	</div>
	{#if visibleCount < filteredOptions.length}
		<div class="mt-1 flex flex-wrap items-center gap-2">
			<button
				type="button"
				class="rounded-md px-2 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/10"
				onclick={() => (visibleCount = Math.min(filteredOptions.length, visibleCount + PAGE_SIZE))}
			>
				Показать ещё ({filteredOptions.length - visibleCount})
			</button>
			<button
				type="button"
				class="rounded-md px-2 py-1.5 text-[11px] font-medium text-muted-foreground hover:bg-muted"
				onclick={() => (visibleCount = filteredOptions.length)}
			>
				Показать все
			</button>
		</div>
	{/if}
	{#if options.length === 0}
		<p class="text-[11px] text-muted-foreground">
			{strings.broadcasts.formCoverGalleryEmpty}
		</p>
	{:else if filteredOptions.length === 0}
		<p class="text-[11px] text-muted-foreground">Изображения не найдены</p>
	{/if}
</div>
