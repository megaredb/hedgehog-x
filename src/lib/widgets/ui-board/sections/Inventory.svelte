<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import { libSveltePaths, routePagePaths } from './inventory-parts/sources';

	type LayerKey = 'app' | 'shared' | 'entities' | 'features' | 'widgets' | 'routes' | 'server';

	interface Layer {
		key: string;
		label: string;
		hint: string;
		paths: string[];
	}

	const layerOrder: LayerKey[] = [
		'app',
		'shared',
		'entities',
		'features',
		'widgets',
		'routes',
		'server'
	];

	const layerHints: Record<LayerKey, string> = {
		app: 'слой приложения — Svelte-файлов нет',
		shared: 'shared/ui-компоненты и общие примитивы',
		entities: 'сущности — Svelte-файлов нет',
		features: 'фичи: публичные, плеер, админка',
		widgets: 'виджеты: плеер, шапка, эта доска',
		routes: '+page*.svelte из src/routes (включая +page@.svelte)',
		server: 'серверный слой — только .ts, Svelte-файлов нет'
	};

	const libPaths = libSveltePaths;
	const routePaths = routePagePaths;

	const buckets: Record<LayerKey, string[]> = {
		app: [],
		shared: [],
		entities: [],
		features: [],
		widgets: [],
		routes: [],
		server: []
	};
	const otherPaths: string[] = [];

	for (const path of libPaths) {
		const segment = /^src\/lib\/([^/]+)\//.exec(path)?.[1];
		if (
			segment === 'app' ||
			segment === 'shared' ||
			segment === 'entities' ||
			segment === 'features' ||
			segment === 'widgets' ||
			segment === 'server'
		) {
			buckets[segment].push(path);
		} else {
			otherPaths.push(path);
		}
	}
	buckets.routes = routePaths;

	const layers: Layer[] = [
		...layerOrder.map((key) => ({ key, label: key, hint: layerHints[key], paths: buckets[key] })),
		...(otherPaths.length
			? [{ key: 'other', label: 'other', hint: 'вне известных слоёв', paths: otherPaths }]
			: [])
	];

	const filledLayers = layers.filter((layer) => layer.paths.length > 0);
	const emptyLayers = layers.filter((layer) => layer.paths.length === 0);

	const total = libPaths.length + routePaths.length;
	const libCount = libPaths.length;
	const routeCount = routePaths.length;
	const sharedUiCount = libPaths.filter((path) => path.startsWith('src/lib/shared/ui/')).length;

	// Counted by file name; shared/ui dialog|drawer|sheet primitives and the
	// dev-only board helpers themselves are excluded.
	const MODAL_NAME = /(?:Modal|Dialog|Lightbox|Drawer|Sheet)/i;
	const MODAL_EXCLUDED = /^src\/lib\/(?:shared\/ui\/(?:dialog|drawer|sheet)|widgets\/ui-board)\//;
	const modalPaths = libPaths.filter(
		(path) => MODAL_NAME.test(path.split('/').pop() ?? '') && !MODAL_EXCLUDED.test(path)
	);
</script>

<BoardSection
	id="level-inventory"
	index="07"
	title="inventory — полный охват исходников"
	subtitle="Автоматический срез дерева через import.meta.glob: каждый .svelte из src/lib и каждый +page*.svelte из src/routes. Сгруппировано по FSD-слоям — ни один файл не выпадает из доски вручную."
>
	<Specimen
		file="import.meta.glob('/src/lib/**/*.svelte') + import.meta.glob('/src/routes/**/+page*.svelte')"
		note="источник — реальные файлы, не ручной список · обновляется сам"
		provenance="real"
	>
		<div class="inv-body">
			<div class="inv-summary">
				<div class="inv-metric">
					<span class="inv-metric-value">{total}</span>
					<span class="inv-metric-label">Svelte-файлов всего</span>
				</div>
				<div class="inv-metric">
					<span class="inv-metric-value">{libCount}</span>
					<span class="inv-metric-label">src/lib/**/*.svelte</span>
				</div>
				<div class="inv-metric">
					<span class="inv-metric-value">{routeCount}</span>
					<span class="inv-metric-label">src/routes/**/+page*.svelte</span>
				</div>
				<div class="inv-metric">
					<span class="inv-metric-value">{sharedUiCount}</span>
					<span class="inv-metric-label">shared/ui .svelte</span>
				</div>
				<div class="inv-metric">
					<span class="inv-metric-value">{modalPaths.length}</span>
					<span class="inv-metric-label">modal-like по имени файла</span>
				</div>
			</div>

			<p class="inv-caption">
				Модальные считаются по имени (Modal / Dialog / Lightbox / Drawer / Sheet), без примитивов
				<code>shared/ui/dialog|drawer|sheet</code> и dev-хелперов доски — это ориентир, а не замена живой
				галерее модалок. Полный список путей ниже — источник истины.
			</p>

			<ul class="inv-layer-strip" aria-label="Количество файлов по FSD-слоям">
				{#each layers as layer (layer.key)}
					<li class="inv-layer-chip">
						<span class="inv-layer-chip-name">{layer.label}</span>
						<span class="inv-layer-chip-count">{layer.paths.length}</span>
					</li>
				{/each}
			</ul>

			{#each filledLayers as layer (layer.key)}
				<section class="inv-layer" aria-labelledby={`inv-layer-${layer.key}`}>
					<header class="inv-layer-head">
						<h3 class="inv-layer-name" id={`inv-layer-${layer.key}`}>{layer.label}</h3>
						<span class="inv-layer-hint">{layer.hint}</span>
						<span class="inv-layer-count">{layer.paths.length} файлов</span>
					</header>
					<ol class="inv-paths">
						{#each layer.paths as path (path)}
							<li class="inv-path"><code>{path}</code></li>
						{/each}
					</ol>
				</section>
			{/each}

			{#if emptyLayers.length > 0}
				<p class="inv-empty">
					Слои без Svelte-файлов: {emptyLayers.map((layer) => `${layer.label} — 0`).join(' · ')}.
					app, entities и server живут в .ts; инвентарь перечисляет только Svelte-компоненты.
				</p>
			{/if}
		</div>
	</Specimen>

	<p class="inv-hint">
		Это индекс, а не рендер: живые состояния компонентов — в секциях LEVEL 01–06 (shared/ui,
		entities, features, widgets, chrome, modal gallery), реальные страницы и мобильные артборды — в
		LEVEL 08–09.
	</p>
</BoardSection>

<style>
	.inv-body {
		display: flex;
		flex-direction: column;
		gap: 30px;
		width: 2160px;
	}
	.inv-summary {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 12px 48px;
		padding-bottom: 18px;
		border-bottom: 1px dashed color-mix(in oklab, var(--foreground) 24%, transparent);
	}
	.inv-metric {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.inv-metric-value {
		font: 800 42px/0.95 var(--ub-mono);
		letter-spacing: -0.05em;
		font-variant-numeric: tabular-nums;
	}
	.inv-metric-label {
		font: 600 10px/1.3 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.inv-caption {
		max-width: 1000px;
		margin: 0;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.inv-caption code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.inv-layer-strip {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 28px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.inv-layer-chip {
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
		font-family: var(--ub-mono);
		font-size: 11px;
	}
	.inv-layer-chip-name {
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.inv-layer-chip-count {
		font-size: 14px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.inv-layer {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.inv-layer-head {
		display: flex;
		align-items: baseline;
		gap: 14px;
		padding-bottom: 8px;
		border-bottom: 1px solid color-mix(in oklab, var(--foreground) 12%, transparent);
	}
	.inv-layer-name {
		margin: 0;
		font: 800 22px/1 var(--ub-mono);
		letter-spacing: -0.01em;
	}
	.inv-layer-hint {
		font-size: 12px;
		color: var(--muted-foreground);
	}
	.inv-layer-count {
		margin-left: auto;
		font: 600 10px/1 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.inv-paths {
		width: 2160px;
		margin: 0;
		padding: 0;
		list-style: none;
		column-count: 4;
		column-gap: 32px;
	}
	.inv-path {
		margin: 0;
		padding: 0;
		break-inside: avoid;
	}
	.inv-path code {
		display: block;
		font: 500 11px/1.62 var(--ub-mono);
		letter-spacing: -0.01em;
		color: color-mix(in oklab, var(--foreground) 86%, transparent);
		overflow-wrap: anywhere;
	}
	.inv-empty {
		margin: 0;
		font: 500 11px/1.7 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.inv-hint {
		max-width: 900px;
		margin: -30px 0 0;
		font-size: 13px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
</style>
