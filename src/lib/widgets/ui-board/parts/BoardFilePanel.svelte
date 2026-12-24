<script lang="ts">
	import { ChevronDown, ChevronRight, FileCode, Folder, Layers, Search, X } from '@lucide/svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { libSveltePaths, routePagePaths } from '../sections/inventory-parts/sources';
	import {
		buildBoardFileTree,
		defaultCollapsedBoardFileNodes,
		flattenBoardFileTree,
		type BoardFileRow
	} from './board-file-tree';

	let { onpick }: { onpick: (path: string) => void } = $props();

	const model = buildBoardFileTree([...libSveltePaths, ...routePagePaths]);
	const ROW_HEIGHT = 26;
	const OVERSCAN = 6;

	let filter = $state('');
	const collapsed = new SvelteSet<string>(defaultCollapsedBoardFileNodes(model));
	let scrollTop = $state(0);
	let listHeight = $state(360);
	let listEl = $state<HTMLDivElement | null>(null);

	const isFiltering = $derived(filter.trim().length > 0);
	const flat = $derived(flattenBoardFileTree(model, collapsed, filter));
	const rows = $derived(flat.rows);
	const firstRow = $derived(Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN));
	const lastRow = $derived(
		Math.min(rows.length, Math.ceil((scrollTop + listHeight) / ROW_HEIGHT) + OVERSCAN)
	);
	const visibleRows = $derived(rows.slice(firstRow, lastRow));

	$effect(() => {
		const el = listEl;
		if (!el) return;
		listHeight = el.clientHeight;
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(() => {
			listHeight = el.clientHeight;
		});
		observer.observe(el);
		return () => observer.disconnect();
	});

	$effect(() => {
		// Reset scroll when the filter changes so results start at the top.
		void filter;
		if (listEl) listEl.scrollTop = 0;
		scrollTop = 0;
	});

	function toggle(id: string) {
		if (isFiltering) return;
		if (collapsed.has(id)) collapsed.delete(id);
		else collapsed.add(id);
	}

	function choose(row: BoardFileRow) {
		if (row.kind === 'leaf' && row.path) {
			onpick(row.path);
			return;
		}
		toggle(row.id);
	}
</script>

<div class="ub-file-panel">
	<label class="ub-panel-filter">
		<Search size={13} aria-hidden="true" />
		<input
			type="search"
			bind:value={filter}
			placeholder="Фильтр файлов…"
			aria-label="Фильтр файлов"
			autocomplete="off"
			spellcheck="false"
			onkeydown={(event) => {
				if (event.key === 'Escape') filter = '';
			}}
		/>
		{#if filter}
			<button
				type="button"
				class="ub-panel-filter-clear"
				onclick={() => (filter = '')}
				aria-label="Очистить фильтр файлов"><X size={12} aria-hidden="true" /></button
			>
		{/if}
	</label>
	<p class="ub-panel-meta" aria-live="polite">
		<span>{model.leafCount.toLocaleString('ru-RU')} файлов</span>
		{#if isFiltering}<span>· найдено {flat.matchCount.toLocaleString('ru-RU')}</span>{/if}
	</p>
	{#if rows.length === 0}
		<p class="ub-panel-empty">Файлы не найдены. Измените фильтр или очистите его.</p>
	{:else}
		<div
			bind:this={listEl}
			class="ub-tree-scroll"
			role="tree"
			aria-label="Дерево файлов: слой FSD → модуль → часть"
			onscroll={(event) => (scrollTop = event.currentTarget.scrollTop)}
		>
			<div class="ub-tree-spacer" style={`height: ${rows.length * ROW_HEIGHT}px`}>
				{#each visibleRows as row, index (row.id)}
					<button
						type="button"
						class="ub-tree-row"
						class:ub-tree-row--leaf={row.kind === 'leaf'}
						class:ub-tree-row--layer={row.kind === 'layer'}
						role="treeitem"
						aria-selected="false"
						aria-level={row.depth + 1}
						aria-expanded={row.kind === 'leaf' ? undefined : !row.collapsed}
						title={row.path ?? row.label}
						style={`top: ${(firstRow + index) * ROW_HEIGHT}px; padding-left: ${8 + row.depth * 14}px;`}
						onclick={() => choose(row)}
					>
						<span class="ub-tree-chevron" aria-hidden="true">
							{#if row.kind !== 'leaf'}
								{#if row.collapsed}<ChevronRight size={12} />{:else}<ChevronDown size={12} />{/if}
							{/if}
						</span>
						<span class="ub-tree-icon" aria-hidden="true">
							{#if row.kind === 'layer'}<Layers size={12} />{:else if row.kind === 'module'}<Folder
									size={12}
								/>{:else}<FileCode size={12} />{/if}
						</span>
						<span class="ub-tree-label">{row.label}</span>
						{#if row.kind !== 'leaf'}
							<span class="ub-tree-count">{row.count}</span>
						{/if}
					</button>
				{/each}
			</div>
		</div>
	{/if}
	<p class="ub-panel-hint">
		Клик по файлу — поиск по доске и камера к совпадениям. Дерево собирается из libSveltePaths +
		routePagePaths.
	</p>
</div>

<style>
	.ub-file-panel {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-height: 0;
		flex: 1;
	}
	.ub-panel-filter {
		display: flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 8px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--muted-foreground);
	}
	.ub-panel-filter:focus-within {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ub-panel-filter input {
		min-width: 0;
		width: 100%;
		border: 0;
		background: transparent;
		color: var(--foreground);
		font: 500 11px/1 var(--ub-mono);
		outline: none;
	}
	.ub-panel-filter input::-webkit-search-cancel-button {
		display: none;
	}
	.ub-panel-filter-clear {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 18px;
		height: 18px;
		border: 0;
		border-radius: 4px;
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.ub-panel-filter-clear:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ub-panel-meta {
		display: flex;
		gap: 5px;
		margin: 0;
		font: 600 9px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		letter-spacing: 0.03em;
	}
	.ub-tree-scroll {
		position: relative;
		min-height: 0;
		flex: 1;
		overflow: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: color-mix(in oklab, var(--background) 70%, transparent);
	}
	.ub-tree-spacer {
		position: relative;
		width: 100%;
	}
	.ub-tree-row {
		position: absolute;
		left: 0;
		right: 0;
		display: flex;
		align-items: center;
		gap: 4px;
		height: 26px;
		padding-right: 8px;
		border: 0;
		background: transparent;
		color: var(--foreground);
		font: 500 10.5px/1 var(--ub-mono);
		text-align: left;
		cursor: pointer;
		white-space: nowrap;
	}
	.ub-tree-row:hover {
		background: var(--accent);
	}
	.ub-tree-row:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: -2px;
	}
	.ub-tree-row--layer {
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.ub-tree-row--leaf {
		color: color-mix(in oklab, var(--foreground) 82%, transparent);
	}
	.ub-tree-chevron {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 12px;
		flex: none;
		color: var(--muted-foreground);
	}
	.ub-tree-icon {
		display: inline-flex;
		flex: none;
		color: var(--muted-foreground);
	}
	.ub-tree-label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ub-tree-count {
		margin-left: auto;
		padding-left: 8px;
		flex: none;
		font: 600 9px/1 var(--ub-mono);
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
	}
	.ub-panel-empty {
		margin: 0;
		padding: 14px 6px;
		font-size: 11px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
	.ub-panel-hint {
		margin: 0;
		font: 500 9px/1.45 var(--ub-mono);
		color: var(--muted-foreground);
	}
</style>
