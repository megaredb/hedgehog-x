<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		BookOpen,
		Bookmark,
		Compass,
		CornerDownLeft,
		Eye,
		FileText,
		Image,
		Layers,
		ListMusic,
		LoaderCircle,
		Search,
		Settings,
		Shield,
		Type,
		X
	} from '@lucide/svelte';
	import type { LucideIcon } from '@lucide/svelte';
	import * as Dialog from '$lib/shared/ui/dialog';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';
	import {
		SEARCH_QUERY_MAX_LENGTH,
		SEARCH_QUERY_MIN_LENGTH,
		normalizeSearchQuery,
		type SearchAdminMode,
		type SearchGroupKey,
		type SearchResponse,
		type SearchResultItem
	} from '$lib/shared/lib/search';
	import {
		clampSearchIndex,
		flattenSearchGroups,
		highlightSearchParts,
		moveSearchIndex
	} from './model';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	const SEARCH_DEBOUNCE_MS = 220;
	const GROUP_LABELS: Record<SearchGroupKey, string> = {
		books: strings.search.groups.books,
		volumes: strings.search.groups.volumes,
		chapters: strings.search.groups.chapters,
		illustrations: strings.search.groups.illustrations,
		bookmarks: strings.search.groups.bookmarks,
		pages: strings.search.groups.pages,
		menu: strings.search.groups.menu,
		settings: strings.search.groups.settings,
		interface: strings.search.groups.interface,
		admin: strings.search.groups.admin
	};
	const GROUP_ICONS: Record<SearchGroupKey, LucideIcon> = {
		books: BookOpen,
		volumes: Layers,
		chapters: ListMusic,
		illustrations: Image,
		bookmarks: Bookmark,
		pages: FileText,
		menu: Compass,
		settings: Settings,
		interface: Type,
		admin: Shield
	};

	let inputEl = $state<HTMLInputElement | null>(null);
	let resultsEl = $state<HTMLDivElement | null>(null);
	let query = $state('');
	let response = $state<SearchResponse | null>(null);
	let loading = $state(false);
	let failed = $state(false);
	let activeIndex = $state(0);
	let filter = $state<'all' | SearchGroupKey>('all');
	let spoilers = $state(false);
	let adminMode = $state<SearchAdminMode>('all');
	const isAdmin = $derived(Boolean(page.data.isAdmin));

	const queryValue = $derived(normalizeSearchQuery(query));
	const tooShort = $derived(queryValue.length > 0 && queryValue.length < SEARCH_QUERY_MIN_LENGTH);
	const resultResponse = $derived(
		response &&
			response.query === queryValue &&
			Boolean(response.spoilers) === spoilers &&
			(response.adminMode ?? 'all') === adminMode
			? response
			: null
	);
	const responseGroups = $derived(resultResponse?.groups ?? []);
	const visibleGroups = $derived(
		filter === 'all' ? responseGroups : responseGroups.filter((group) => group.key === filter)
	);
	const flatItems = $derived(flattenSearchGroups(visibleGroups));
	const indexedGroups = $derived.by(() => {
		let index = 0;
		return visibleGroups.map((group) => ({
			key: group.key,
			items: group.items.map((item) => ({ item, index: index++ }))
		}));
	});
	const safeActiveIndex = $derived(clampSearchIndex(activeIndex, flatItems.length));
	const activeItem = $derived(flatItems[safeActiveIndex] ?? null);
	const activeOptionId = $derived(activeItem ? optionId(safeActiveIndex) : undefined);

	function optionId(index: number): string {
		return `global-search-option-${index}`;
	}

	$effect(() => {
		if (!open) {
			query = '';
			response = null;
			loading = false;
			failed = false;
			activeIndex = 0;
			filter = 'all';
			spoilers = false;
			adminMode = 'all';
			return;
		}
		const value = queryValue;
		const includeSpoilers = spoilers;
		const includeAdminMode = isAdmin ? adminMode : 'all';
		if (value.length < SEARCH_QUERY_MIN_LENGTH) {
			response = null;
			loading = false;
			failed = false;
			activeIndex = 0;
			return;
		}

		response = null;
		loading = true;
		failed = false;
		activeIndex = 0;
		const controller = new AbortController();
		let disposed = false;
		const timer = setTimeout(() => {
			const queryParts = ['q=' + encodeURIComponent(value)];
			if (includeSpoilers) queryParts.push('spoilers=1');
			if (includeAdminMode !== 'all') queryParts.push('adminMode=' + includeAdminMode);
			fetch('/api/search?' + queryParts.join('&'), {
				signal: controller.signal,
				cache: 'no-store'
			})
				.then(async (res) => {
					if (!res.ok) throw new Error('Search request failed');
					return (await res.json()) as SearchResponse;
				})
				.then((data) => {
					if (disposed) return;
					response = data;
					loading = false;
					activeIndex = 0;
					if (filter !== 'all' && !data.groups.some((group) => group.key === filter)) {
						filter = 'all';
					}
					if (resultsEl) resultsEl.scrollTop = 0;
				})
				.catch(() => {
					if (disposed || controller.signal.aborted) return;
					failed = true;
					loading = false;
				});
		}, SEARCH_DEBOUNCE_MS);

		return () => {
			disposed = true;
			clearTimeout(timer);
			controller.abort();
		};
	});

	$effect(() => {
		const id = activeOptionId;
		if (!id) return;
		document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
	});

	onMount(() => {
		const handleKeydown = (event: KeyboardEvent) => {
			if (event.defaultPrevented) return;
			if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
			// `code` keeps the shortcut working on a Russian keyboard layout.
			if (event.code !== 'KeyK' && event.key.toLowerCase() !== 'k') return;
			event.preventDefault();
			open = true;
		};
		window.addEventListener('keydown', handleKeydown);
		return () => window.removeEventListener('keydown', handleKeydown);
	});

	function handleInputKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			activeIndex = moveSearchIndex(safeActiveIndex, 1, flatItems.length);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			activeIndex = moveSearchIndex(safeActiveIndex, -1, flatItems.length);
		} else if (event.key === 'Enter' && activeItem) {
			event.preventDefault();
			void openResult(activeItem);
		}
	}

	function normalizedElementText(value: string): string {
		return value.replace(/\s+/g, ' ').trim().toLocaleLowerCase('ru-RU');
	}

	function findSearchTarget(title: string): HTMLElement | null {
		const needle = normalizedElementText(title).replace(/…$/, '');
		if (!needle) return null;
		const selector = 'h1,h2,h3,h4,h5,h6,p,span,strong,dt,dd,label,button,a,summary,li,th,td';
		let match: HTMLElement | null = null;
		let matchLength = Number.POSITIVE_INFINITY;
		for (const candidate of document.querySelectorAll<HTMLElement>(selector)) {
			if (candidate.closest('[role="dialog"],[aria-hidden="true"]')) continue;
			const text = normalizedElementText(candidate.textContent ?? '');
			if (!text || (text !== needle && !(needle.length >= 8 && text.includes(needle)))) continue;
			const rect = candidate.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			if (text.length < matchLength) {
				match = candidate;
				matchLength = text.length;
			}
		}
		return match;
	}

	async function waitForSearchTarget(item: SearchResultItem): Promise<HTMLElement | null> {
		const deadline = Date.now() + 2500;
		while (Date.now() < deadline) {
			await tick();
			const anchor = item.anchor ? document.getElementById(item.anchor) : null;
			if (anchor) return anchor;
			const textMatch = findSearchTarget(item.title);
			if (textMatch) return textMatch;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		return null;
	}

	async function openResult(item: SearchResultItem) {
		open = false;
		try {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- server returns concrete resolved paths with query
			await goto(item.href);
		} catch {
			// Navigation errors are surfaced by SvelteKit's error boundary.
			return;
		}
		const target = await waitForSearchTarget(item);
		if (!target) return;
		target.scrollIntoView({
			block: 'center',
			behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
		target.setAttribute('data-search-target', 'true');
		window.setTimeout(() => target.removeAttribute('data-search-target'), 1600);
	}

	function setAdminMode(next: SearchAdminMode) {
		if (!isAdmin) return;
		adminMode = next;
		activeIndex = 0;
		if (resultsEl) resultsEl.scrollTop = 0;
	}

	function selectFilter(next: 'all' | SearchGroupKey) {
		filter = next;
		activeIndex = 0;
		if (resultsEl) resultsEl.scrollTop = 0;
		inputEl?.focus();
	}

	function clearQuery() {
		query = '';
		inputEl?.focus();
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		data-guide="search-dialog"
		showCloseButton={false}
		class="top-[8vh] flex max-h-[min(78dvh,600px)] w-[calc(100%-1rem)] max-w-2xl -translate-y-0 flex-col gap-0 overflow-hidden rounded-2xl border-border/60 bg-popover p-0 shadow-2xl sm:top-[14vh] sm:w-full"
		onOpenAutoFocus={(event) => {
			event.preventDefault();
			void tick().then(() => inputEl?.focus());
		}}
	>
		<Dialog.Title class="sr-only">{strings.search.title}</Dialog.Title>
		<Dialog.Description class="sr-only">{strings.search.description}</Dialog.Description>

		<div class="flex shrink-0 items-center gap-2 border-b border-border/60 px-3 sm:px-4">
			<Search class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
			<input
				bind:this={inputEl}
				bind:value={query}
				id="global-search-input"
				type="text"
				role="combobox"
				aria-label={strings.search.inputAria}
				aria-expanded={Boolean(resultResponse?.groups.length)}
				aria-controls={resultResponse?.groups.length ? 'global-search-results' : undefined}
				aria-autocomplete="list"
				aria-activedescendant={activeOptionId}
				placeholder={strings.search.placeholder}
				maxlength={SEARCH_QUERY_MAX_LENGTH}
				autocomplete="off"
				spellcheck="false"
				enterkeyhint="go"
				class="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-lg"
				onkeydown={handleInputKeydown}
			/>
			{#if query}
				<button
					type="button"
					class="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onclick={clearQuery}
					aria-label={strings.search.clear}
				>
					<X class="size-4" aria-hidden="true" />
				</button>
			{/if}
			<kbd
				class="hidden shrink-0 rounded border border-border/70 bg-muted/60 px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground sm:inline-block"
				>{strings.search.shortcut}</kbd
			>
		</div>

		<div
			class="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border/60 px-3 py-2 sm:px-4"
		>
			<div
				class="flex flex-wrap items-center gap-1"
				role="group"
				aria-label={strings.search.filterAria}
			>
				<button
					type="button"
					aria-pressed={filter === 'all'}
					class="h-7 cursor-pointer rounded-full border px-2.5 text-xs transition {filter === 'all'
						? 'border-primary/40 bg-primary/15 text-foreground'
						: 'border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground'}"
					onclick={() => selectFilter('all')}
				>
					{strings.search.filterAll}
				</button>
				{#each responseGroups as group (group.key)}
					<button
						type="button"
						data-search-filter={group.key}
						aria-pressed={filter === group.key}
						class="h-7 cursor-pointer rounded-full border px-2.5 text-xs transition {filter ===
						group.key
							? 'border-primary/40 bg-primary/15 text-foreground'
							: 'border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground'}"
						onclick={() => selectFilter(group.key)}
					>
						{GROUP_LABELS[group.key]} <span class="opacity-60">{group.items.length}</span>
					</button>
				{/each}
			</div>
			<label
				class="ml-auto flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground"
				title={strings.search.spoilersHint}
			>
				<Eye class="size-3.5" aria-hidden="true" />
				<span>{strings.search.spoilersLabel}</span>
				<Switch
					checked={spoilers}
					onCheckedChange={(next) => {
						spoilers = next;
						activeIndex = 0;
					}}
					aria-label={strings.search.spoilersLabel}
				/>
			</label>
		</div>

		{#if isAdmin}
			<div
				data-slot="search-admin-scope"
				class="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border/60 px-3 py-2 text-xs text-muted-foreground sm:px-4"
				role="group"
				aria-label={strings.search.adminScopeLabel}
			>
				<span class="font-medium">{strings.search.adminScopeLabel}</span>
				<label class="flex cursor-pointer items-center gap-1.5">
					<span>{strings.search.adminExclude}</span>
					<Switch
						checked={adminMode === 'exclude'}
						onCheckedChange={(next) => setAdminMode(next ? 'exclude' : 'all')}
						aria-label={strings.search.adminExclude}
					/>
				</label>
				<label class="flex cursor-pointer items-center gap-1.5">
					<span>{strings.search.adminOnly}</span>
					<Switch
						checked={adminMode === 'only'}
						onCheckedChange={(next) => setAdminMode(next ? 'only' : 'all')}
						aria-label={strings.search.adminOnly}
					/>
				</label>
			</div>
		{/if}

		<div bind:this={resultsEl} class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
			{#if failed}
				<p role="alert" class="px-3 py-10 text-center text-sm text-muted-foreground">
					{strings.search.error}
				</p>
			{:else if queryValue.length === 0}
				<p class="px-3 py-10 text-center text-sm text-muted-foreground">
					{strings.search.idleHint}
				</p>
			{:else if tooShort}
				<p class="px-3 py-10 text-center text-sm text-muted-foreground">
					{strings.search.minLengthHint(SEARCH_QUERY_MIN_LENGTH)}
				</p>
			{:else if loading || !resultResponse}
				<div
					role="status"
					class="flex items-center justify-center gap-2 px-3 py-10 text-sm text-muted-foreground"
				>
					<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
					{strings.search.loading}
				</div>
			{:else if resultResponse.groups.length === 0}
				<p role="status" class="px-3 py-10 text-center text-sm text-muted-foreground">
					{strings.search.noResults(queryValue)}
				</p>
			{:else}
				<div id="global-search-results" role="listbox" aria-label={strings.search.resultsAria}>
					{#each indexedGroups as group (group.key)}
						{@const GroupIcon = GROUP_ICONS[group.key]}
						<div role="group" aria-label={GROUP_LABELS[group.key]} class="pb-1.5">
							<div
								aria-hidden="true"
								class="flex items-center gap-1.5 px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
							>
								<GroupIcon class="size-3.5" aria-hidden="true" />
								<span>{GROUP_LABELS[group.key]}</span>
								<span class="ml-auto font-medium">{group.items.length}</span>
							</div>
							{#each group.items as entry (entry.item.id)}
								{@const item = entry.item}
								<button
									type="button"
									id={optionId(entry.index)}
									role="option"
									tabindex="-1"
									aria-selected={entry.index === safeActiveIndex}
									onclick={() => void openResult(item)}
									onmouseenter={() => (activeIndex = entry.index)}
									class="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors {entry.index ===
									safeActiveIndex
										? 'bg-accent text-accent-foreground'
										: 'hover:bg-muted/60'}"
								>
									{#if item.imageUrl}
										<img
											src={item.imageUrl}
											alt=""
											loading="lazy"
											decoding="async"
											class="size-9 shrink-0 rounded-md bg-muted object-cover"
										/>
									{:else}
										<span
											class="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
										>
											<GroupIcon class="size-4" aria-hidden="true" />
										</span>
									{/if}
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-medium">
											{#each highlightSearchParts(item.title, queryValue) as part, partIndex (partIndex)}
												{#if part.match}
													<mark class="rounded-sm bg-primary/20 px-px text-foreground"
														>{part.text}</mark
													>
												{:else}{part.text}{/if}
											{/each}
										</span>
										{#if item.subtitle}
											<span class="block truncate text-xs text-muted-foreground">
												{item.subtitle}
											</span>
										{/if}
									</span>
									<CornerDownLeft
										class="size-4 shrink-0 text-muted-foreground {entry.index === safeActiveIndex
											? 'opacity-100'
											: 'opacity-0'}"
										aria-hidden="true"
									/>
								</button>
							{/each}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div
			class="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground"
		>
			<span class="truncate">{strings.search.keyboardHint}</span>
			{#if resultResponse && flatItems.length > 0}
				<span aria-live="polite" class="shrink-0">
					{strings.search.total(flatItems.length)}
				</span>
			{/if}
		</div>
	</Dialog.Content>
</Dialog.Root>
