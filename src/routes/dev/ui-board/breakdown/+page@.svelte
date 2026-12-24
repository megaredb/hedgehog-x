<script lang="ts">
	import '../../../layout.css';
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';
	import type { BreakdownToken } from './breakdown.server';

	let { data }: { data: PageData } = $props();

	const breakdown = $derived(data.breakdown);
	const title = $derived(data.title);
	const layoutTokens = $derived(breakdown.tokens.used.filter((token) => token.fromLayout));
	const localTokens = $derived(breakdown.tokens.used.filter((token) => !token.fromLayout));
	const iconTotal = $derived(
		breakdown.icons.lucide.length + breakdown.icons.brand.length + breakdown.icons.local.length
	);
	const totalKb = $derived(Math.round(breakdown.totalBytes / 1024));

	function fileHref(file: string): string {
		return '/dev/ui-board/breakdown?file=' + encodeURIComponent(file);
	}

	function shortShared(file: string): string {
		return file.replace('src/lib/shared/ui/', '');
	}

	function tokenTitle(token: BreakdownToken): string {
		return token.value
			? 'layout.css: ' + token.value
			: 'Не определена в layout.css (локальная/компонентная переменная)';
	}
</script>

<svelte:head>
	<title>{title} — breakdown — UI/UX Board</title>
</svelte:head>

<div class="bd-root">
	<div class="bd-wrap">
		<header class="bd-header">
			<a class="bd-back" href={resolve('/dev/ui-board')}>← к доске</a>
			<div class="bd-headline">
				<p class="bd-kicker">UI/UX BOARD · BREAKDOWN</p>
				<h1 class="bd-title">{title}</h1>
				<p class="bd-source">
					{#if breakdown.routePath}
						<code>{breakdown.routePath}</code>
						<span class="bd-arrow" aria-hidden="true">→</span>
					{/if}
					<code>{breakdown.source}</code>
				</p>
			</div>
			<div class="bd-stats" aria-label="Сводка разложения">
				<span class="bd-stat"><b>{breakdown.nodes.length}</b> файлов</span>
				<span class="bd-stat"><b>{totalKb}</b> КБ</span>
				<span class="bd-stat"><b>{breakdown.tokens.used.length}</b> CSS-переменных</span>
				<span class="bd-stat"><b>{breakdown.families.length}</b> семейств</span>
				<span class="bd-stat"><b>{breakdown.sharedUi.length}</b> shared/ui</span>
				<span class="bd-stat"><b>{iconTotal}</b> иконок</span>
			</div>
		</header>

		<main class="bd-main">
			<section class="bd-section" id="bd-tokens">
				<h2>
					Токены
					<span class="bd-count"
						>{breakdown.tokens.totalRefs} var(--…) · {breakdown.tokens.used.length} имён ·
						{breakdown.families.length} семейств</span
					>
				</h2>
				<p class="bd-note">
					CSS-переменные, встреченные в <code>var(--…)</code> внутри транзитивного замыкания, и семантические
					Tailwind-семейства классов (primary, success, warning, destructive, muted…).
				</p>

				<h3>
					CSS-переменные <span class="bd-count">{breakdown.tokens.used.length}</span>
				</h3>
				{#if breakdown.tokens.used.length === 0}
					<p class="bd-empty">CSS-переменные var(--…) в замыкании не найдены.</p>
				{:else}
					<div class="bd-token-groups">
						<div class="bd-token-group">
							<h4>Из layout.css <span class="bd-count">{layoutTokens.length}</span></h4>
							{#if layoutTokens.length === 0}
								<p class="bd-empty">не найдено</p>
							{:else}
								<ul class="bd-chips">
									{#each layoutTokens as token (token.name)}
										<li class="bd-chip" title={tokenTitle(token)}>
											<code>{token.name}</code>
											<span class="bd-chip-count">×{token.count} · {token.files} ф.</span>
										</li>
									{/each}
								</ul>
							{/if}
						</div>
						<div class="bd-token-group">
							<h4>
								Локальные / не из layout.css <span class="bd-count">{localTokens.length}</span>
							</h4>
							{#if localTokens.length === 0}
								<p class="bd-empty">не найдено</p>
							{:else}
								<ul class="bd-chips">
									{#each localTokens as token (token.name)}
										<li class="bd-chip" title={tokenTitle(token)}>
											<code>{token.name}</code>
											<span class="bd-chip-count">×{token.count} · {token.files} ф.</span>
										</li>
									{/each}
								</ul>
							{/if}
						</div>
					</div>
				{/if}

				<h3>
					Семантические utility-семейства <span class="bd-count">{breakdown.families.length}</span>
				</h3>
				{#if breakdown.families.length === 0}
					<p class="bd-empty">Семантические utility-семейства в классах не найдены.</p>
				{:else}
					<div class="bd-families">
						{#each breakdown.families as family (family.family)}
							<details class="bd-family">
								<summary>
									<code>{family.family}</code>
									<span class="bd-chip-count">×{family.count}</span>
									<span class="bd-family-classes">{family.classes.length} кл.</span>
								</summary>
								<ul class="bd-chips">
									{#each family.classes as item (item.name)}
										<li class="bd-chip">
											<code>{item.name}</code>
											<span class="bd-chip-count">×{item.count}</span>
										</li>
									{/each}
								</ul>
							</details>
						{/each}
					</div>
				{/if}
			</section>

			<section class="bd-section" id="bd-shared-ui">
				<h2>
					shared/ui <span class="bd-count">{breakdown.sharedUi.length} файлов</span>
				</h2>
				{#if breakdown.sharedUi.length === 0}
					<p class="bd-empty">shared/ui в замыкании не найден.</p>
				{:else}
					<p class="bd-note">
						Все файлы <code>src/lib/shared/ui</code> из замыкания; клик открывает их собственный breakdown
						в новой вкладке.
					</p>
					<ul class="bd-files">
						{#each breakdown.sharedUi as file (file)}
							<li>
								<a
									href={resolve(fileHref(file) as '/')}
									target="_blank"
									rel="noopener noreferrer"
									title={file}
								>
									<code>{shortShared(file)}</code>
									<span aria-hidden="true">↗</span>
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="bd-section" id="bd-icons">
				<h2>
					Иконки
					<span class="bd-count"
						>lucide {breakdown.icons.lucide.length} · brand {breakdown.icons.brand.length} · local
						{breakdown.icons.local.length}</span
					>
				</h2>
				<div class="bd-icons">
					<div class="bd-icon-group">
						<h3>@lucide/svelte <span class="bd-count">{breakdown.icons.lucide.length}</span></h3>
						{#if breakdown.icons.lucide.length === 0}
							<p class="bd-empty">не найдено</p>
						{:else}
							<ul class="bd-chips">
								{#each breakdown.icons.lucide as icon (icon.from + ':' + icon.name)}
									<li class="bd-chip" title={'из ' + icon.from}>
										<code>{icon.name}</code>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
					<div class="bd-icon-group">
						<h3>
							$lib/shared/ui/brand-icons <span class="bd-count">{breakdown.icons.brand.length}</span
							>
						</h3>
						{#if breakdown.icons.brand.length === 0}
							<p class="bd-empty">не найдено</p>
						{:else}
							<ul class="bd-chips">
								{#each breakdown.icons.brand as icon ('brand:' + icon.name)}
									<li class="bd-chip" title={icon.from}>
										<code>{icon.name}</code>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
					<div class="bd-icon-group">
						<h3>
							Локальные icon-компоненты
							<span class="bd-count">{breakdown.icons.local.length}</span>
						</h3>
						{#if breakdown.icons.local.length === 0}
							<p class="bd-empty">не найдено</p>
						{:else}
							<ul class="bd-chips">
								{#each breakdown.icons.local as icon ('local:' + icon.from)}
									<li class="bd-chip" title={icon.from}>
										<code>{icon.name}</code>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				</div>
			</section>

			<section class="bd-section" id="bd-inventory">
				<h2>
					Inventory
					<span class="bd-count"
						>{breakdown.nodes.length} файлов · {breakdown.inventory.length} групп</span
					>
				</h2>
				<p class="bd-note">
					Всё транзитивное замыкание исходника, сгруппированное по FSD-слоям и каталогам. Клик по
					файлу открывает отдельный breakdown в новой вкладке.
				</p>
				{#each breakdown.inventory as group (group.group)}
					<details class="bd-group" open>
						<summary>
							<span class="bd-group-name">{group.group}</span>
							<span class="bd-count">{group.files.length}</span>
						</summary>
						<ul class="bd-files">
							{#each group.files as file (file)}
								<li>
									<a
										href={resolve(fileHref(file) as '/')}
										target="_blank"
										rel="noopener noreferrer"
									>
										<code>{file}</code>
										<span aria-hidden="true">↗</span>
									</a>
								</li>
							{/each}
						</ul>
					</details>
				{/each}
			</section>

			<section class="bd-section" id="bd-tree">
				<h2>
					Граф зависимостей <span class="bd-count">{breakdown.tree.length} узлов</span>
				</h2>
				<details class="bd-tree-wrap">
					<summary>Дерево импортов от {breakdown.source}</summary>
					<ol class="bd-tree">
						{#each breakdown.tree as item, index (index)}
							<li class="bd-tree-item" style={'--bd-depth: ' + item.depth}>
								<span class="bd-tree-mark" aria-hidden="true"
									>{item.kind === 'cycle'
										? '↺'
										: item.kind === 'shared'
											? '↗'
											: item.kind === 'branch'
												? '▾'
												: '·'}</span
								>
								<a
									href={resolve(fileHref(item.path) as '/')}
									target="_blank"
									rel="noopener noreferrer"
								>
									<code>{item.path}</code>
								</a>
								{#if item.kind === 'cycle'}
									<span class="bd-tree-note">цикл</span>
								{:else if item.kind === 'shared'}
									<span class="bd-tree-note">уже выше · {item.children} →</span>
								{:else if item.kind === 'branch'}
									<span class="bd-tree-note">{item.children} →</span>
								{/if}
							</li>
						{/each}
					</ol>
				</details>
				{#if breakdown.unresolved.length > 0}
					<details class="bd-tree-wrap">
						<summary>Не разрешено локальных импортов: {breakdown.unresolved.length}</summary>
						<ul class="bd-chips">
							{#each breakdown.unresolved.slice(0, 40) as item (item.from + ':' + item.spec)}
								<li class="bd-chip" title={item.from}>
									<code>{item.spec}</code>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
			</section>
		</main>

		<footer class="bd-footer">
			Dev-only разложение элемента: сервер читает исходники из <code>src/lib</code> и
			<code>src/routes</code>; доступно только admin/author.
		</footer>
	</div>
</div>

<style>
	.bd-root {
		--bd-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
		min-height: 100dvh;
		background: var(--background);
		color: var(--foreground);
	}

	.bd-wrap {
		display: flex;
		flex-direction: column;
		gap: 36px;
		width: 100%;
		max-width: 1180px;
		margin: 0 auto;
		padding: 28px 24px 96px;
	}

	.bd-header {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding-bottom: 22px;
		border-bottom: 1px solid var(--border);
	}

	.bd-back {
		align-self: flex-start;
		font: 600 11px/1.4 var(--bd-mono);
		color: var(--foreground);
		text-decoration: none;
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 6px 10px;
		background: var(--card);
	}

	.bd-back:hover {
		background: var(--accent);
	}

	.bd-back:focus-visible,
	.bd-files a:focus-visible,
	.bd-tree-item a:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		border-radius: 2px;
	}

	.bd-headline {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	.bd-kicker {
		font: 700 10px/1 var(--bd-mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}

	.bd-title {
		font-size: clamp(26px, 4vw, 40px);
		font-weight: 850;
		line-height: 1.05;
		letter-spacing: -0.03em;
		overflow-wrap: anywhere;
	}

	.bd-source {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 8px;
		font: 500 12px/1.6 var(--bd-mono);
		color: var(--muted-foreground);
		overflow-wrap: anywhere;
	}

	.bd-source code {
		color: var(--foreground);
	}

	.bd-arrow {
		color: var(--muted-foreground);
	}

	.bd-stats {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.bd-stat {
		display: inline-flex;
		align-items: baseline;
		gap: 5px;
		padding: 4px 10px;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--card);
		font-size: 11px;
		line-height: 1.4;
		color: var(--muted-foreground);
	}

	.bd-stat b {
		font: 700 11px/1.2 var(--bd-mono);
		color: var(--foreground);
		font-variant-numeric: tabular-nums;
	}

	.bd-main {
		display: flex;
		flex-direction: column;
		gap: 44px;
	}

	.bd-section {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	.bd-section h2 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 10px;
		font-size: 22px;
		font-weight: 800;
		line-height: 1.2;
		letter-spacing: -0.02em;
	}

	.bd-section h3 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 8px;
		margin-top: 8px;
		font-size: 14px;
		font-weight: 750;
		line-height: 1.3;
	}

	.bd-section h4 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 8px;
		font: 700 10px/1.4 var(--bd-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}

	.bd-count {
		font: 500 11px/1.4 var(--bd-mono);
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
		white-space: normal;
	}

	.bd-note {
		max-width: 92ch;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}

	.bd-note code {
		font-family: var(--bd-mono);
		font-size: 11px;
		color: var(--foreground);
	}

	.bd-empty {
		font-size: 12px;
		line-height: 1.5;
		color: var(--muted-foreground);
		font-style: italic;
	}

	.bd-token-groups {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.bd-token-group {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.bd-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.bd-chip {
		display: inline-flex;
		align-items: baseline;
		gap: 5px;
		max-width: 100%;
		padding: 3px 7px;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--card);
		font: 500 11px/1.4 var(--bd-mono);
	}

	.bd-chip code {
		overflow-wrap: anywhere;
	}

	.bd-chip-count {
		font: 500 10px/1.3 var(--bd-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	.bd-families {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: flex-start;
	}

	.bd-family {
		max-width: 100%;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--card);
	}

	.bd-family summary {
		display: flex;
		align-items: baseline;
		gap: 8px;
		padding: 5px 10px;
		cursor: pointer;
		font: 600 12px/1.4 var(--bd-mono);
		list-style: none;
	}

	.bd-family summary::-webkit-details-marker {
		display: none;
	}

	.bd-family summary code {
		font-weight: 700;
	}

	.bd-family[open] summary {
		border-bottom: 1px dashed var(--border);
	}

	.bd-family-classes {
		font-size: 10px;
		color: var(--muted-foreground);
	}

	.bd-family .bd-chips {
		padding: 8px 10px;
	}

	.bd-files {
		display: flex;
		flex-direction: column;
		gap: 1px;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.bd-files a {
		display: inline-flex;
		align-items: baseline;
		gap: 5px;
		font: 500 11px/1.6 var(--bd-mono);
		color: var(--foreground);
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.bd-files a span {
		color: var(--muted-foreground);
		font-size: 10px;
		white-space: nowrap;
	}

	.bd-files a:hover code {
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.bd-group {
		padding-left: 12px;
		border-left: 2px solid var(--border);
	}

	.bd-group > summary {
		display: flex;
		align-items: baseline;
		gap: 8px;
		padding: 3px 0;
		cursor: pointer;
		font-size: 13px;
		font-weight: 750;
		list-style: none;
	}

	.bd-group > summary::-webkit-details-marker {
		display: none;
	}

	.bd-group > summary::before {
		content: '▸';
		width: 10px;
		color: var(--muted-foreground);
		font-size: 10px;
	}

	.bd-group[open] > summary::before {
		content: '▾';
	}

	.bd-group-name {
		overflow-wrap: anywhere;
	}

	.bd-group .bd-files {
		padding: 4px 0 10px 18px;
	}

	.bd-icons {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 22px;
	}

	.bd-icon-group {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}

	.bd-icon-group h3 {
		margin-top: 0;
	}

	.bd-tree-wrap {
		padding: 10px 14px;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: var(--card);
	}

	.bd-tree-wrap > summary {
		cursor: pointer;
		font-size: 12px;
		font-weight: 700;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}

	.bd-tree {
		list-style: none;
		margin: 10px 0 0;
		padding: 0;
		max-height: 70vh;
		overflow: auto;
		font: 500 11px/1.65 var(--bd-mono);
	}

	.bd-tree-item {
		display: flex;
		align-items: baseline;
		gap: 6px;
		padding-left: calc(var(--bd-depth, 0) * 16px);
	}

	.bd-tree-mark {
		flex: none;
		width: 12px;
		color: var(--muted-foreground);
	}

	.bd-tree-item a {
		color: var(--foreground);
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.bd-tree-item a:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.bd-tree-note {
		flex: none;
		font-size: 10px;
		color: var(--muted-foreground);
		white-space: nowrap;
	}

	.bd-footer {
		padding-top: 14px;
		border-top: 1px solid var(--border);
		font-size: 11px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}

	.bd-footer code {
		font-family: var(--bd-mono);
		font-size: 10px;
	}
</style>
