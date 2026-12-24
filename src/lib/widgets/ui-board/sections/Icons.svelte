<script lang="ts">
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { CryptoIcon, SocialIcon } from '$lib/shared/ui/common';
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import { brandCatalog, catalogMeta, lucideCatalog } from './icons-parts/catalog.generated';

	const iconSizes = [16, 20, 24, 32] as const;
	let iconSize = $state<number>(20);

	const total = lucideCatalog.length + brandCatalog.length;
	const wrapperCount = 3;

	const cryptoExamples = [
		{ symbol: 'ton', kind: 'network', label: 'ton · network' },
		{ symbol: 'ton', kind: 'coin', label: 'ton · coin' },
		{ symbol: 'btc', kind: 'coin', label: 'btc · coin' },
		{ symbol: 'eth', kind: 'coin', label: 'eth · coin' },
		{ symbol: 'usdt', kind: 'coin', label: 'usdt · coin' },
		{ symbol: 'trx', kind: 'coin', label: 'trx · coin' },
		{ symbol: 'xaut', kind: 'coin', label: 'xaut · coin' }
	] as const;

	const socialExamples = ['vk', 'telegram', 'discord', 'boosty', 'github', 'website'] as const;
</script>

<BoardSection
	id="level-icons"
	index="14"
	title="icons — полный каталог иконок проекта"
	subtitle="Автосбор по импортам src/**.ts и src/**.svelte: Lucide (barrel и subpath), все 13 brand-icons и локальные обёртки. Тайл показывает исходный экспорт и число файлов, которые его импортируют."
>
	<Specimen
		file="scripts/ui-board-icons.mjs"
		note="→ sections/icons-parts/catalog.generated.ts · обновить: node scripts/ui-board-icons.mjs"
		provenance="real"
	>
		<div class="ico-body">
			<div class="ico-summary">
				<div class="ico-metric">
					<span class="ico-metric-value">{total}</span>
					<span class="ico-metric-label">иконок в каталоге</span>
				</div>
				<div class="ico-metric">
					<span class="ico-metric-value">{lucideCatalog.length}</span>
					<span class="ico-metric-label">Lucide · @lucide/svelte</span>
				</div>
				<div class="ico-metric">
					<span class="ico-metric-value">{brandCatalog.length}</span>
					<span class="ico-metric-label">brand-icons · локальные SVG</span>
				</div>
				<div class="ico-metric">
					<span class="ico-metric-value">{wrapperCount}</span>
					<span class="ico-metric-label">локальные обёртки</span>
				</div>
				<div class="ico-metric">
					<span class="ico-metric-value">{catalogMeta.scannedFiles}</span>
					<span class="ico-metric-label">файлов src просканировано</span>
				</div>
				<div class="ico-metric">
					<span class="ico-metric-value">{catalogMeta.importFiles}</span>
					<span class="ico-metric-label">файлов импортируют иконки</span>
				</div>
			</div>

			<p class="ico-caption">
				Сканер читает импорты из <code>@lucide/svelte</code> (barrel и
				<code>@lucide/svelte/icons/&lt;kebab&gt;</code>), разворачивает локальные
				<code>as</code>-алиасы в исходные экспорты и отдельно перечисляет все brand-icons. Иконки
				сгруппированы по источнику и отсортированы по имени; <code>×N</code> — в скольких файлах
				<code>src</code> импортируется экспорт (не число рендеров).
			</p>

			<div class="ico-controls">
				<div class="ico-size-group" role="group" aria-label="Размер иконок в каталоге">
					<span class="ico-controls-label">Размер иконок</span>
					{#each iconSizes as size (size)}
						<button
							type="button"
							class="ico-size-btn"
							aria-pressed={iconSize === size}
							onclick={() => (iconSize = size)}>{size} px</button
						>
					{/each}
				</div>
				<span class="ico-controls-hint">реальные компоненты · <code>size={iconSize}</code></span>
			</div>

			<section class="ico-group" aria-labelledby="ico-lucide-title">
				<header class="ico-group-head">
					<h3 class="ico-group-title" id="ico-lucide-title">Lucide</h3>
					<span class="ico-group-source">@lucide/svelte · barrel + icons/&lt;kebab&gt;</span>
					<span class="ico-group-count">{lucideCatalog.length}</span>
				</header>
				<ul class="ico-grid" style={`--ico-size: ${iconSize}px`}>
					{#each lucideCatalog as entry (entry.name)}
						{@const Icon = entry.Icon}
						<li
							class="ico-tile"
							title={`${entry.name} — импортируется в ${entry.files} файлах${
								entry.aliases.length ? ` · в коде как ${entry.aliases.join(', ')}` : ''
							}`}
						>
							<span class="ico-glyph"><Icon size={iconSize} aria-hidden="true" /></span>
							<code class="ico-name">{entry.name}</code>
							<span class="ico-usage">×{entry.files}<span class="ico-sr"> файлов</span></span>
						</li>
					{/each}
				</ul>
			</section>

			<section class="ico-group" aria-labelledby="ico-brand-title">
				<header class="ico-group-head">
					<h3 class="ico-group-title" id="ico-brand-title">Brand icons</h3>
					<span class="ico-group-source">$lib/shared/ui/brand-icons · локальные SVG-компоненты</span
					>
					<span class="ico-group-count">{brandCatalog.length}</span>
				</header>
				<ul class="ico-grid" style={`--ico-size: ${iconSize}px`}>
					{#each brandCatalog as entry (entry.name)}
						{@const Icon = entry.Icon}
						<li class="ico-tile" title={`${entry.name} — импортируется в ${entry.files} файлах`}>
							<span class="ico-glyph"><Icon size={iconSize} /></span>
							<code class="ico-name">{entry.name}</code>
							<span class="ico-usage">×{entry.files}<span class="ico-sr"> файлов</span></span>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</Specimen>

	<Specimen
		file="$lib/shared/ui/common · $lib/features/share/ui/ShareIcon.svelte"
		note="локальные обёртки над brand-icons и Lucide · 3"
		provenance="real"
	>
		<div class="ico-wrappers">
			<section class="ico-wrapper" aria-labelledby="ico-crypto-title">
				<header class="ico-wrapper-head">
					<h3 class="ico-group-title" id="ico-crypto-title">CryptoIcon</h3>
					<code class="ico-group-source">$lib/shared/ui/common</code>
				</header>
				<ul class="ico-wrap-grid">
					{#each cryptoExamples as example (example.label)}
						<li class="ico-wrap-item">
							<CryptoIcon symbol={example.symbol} kind={example.kind} size={24} />
							<code>{example.label}</code>
						</li>
					{/each}
				</ul>
			</section>
			<section class="ico-wrapper" aria-labelledby="ico-social-title">
				<header class="ico-wrapper-head">
					<h3 class="ico-group-title" id="ico-social-title">SocialIcon</h3>
					<code class="ico-group-source">$lib/shared/ui/common</code>
				</header>
				<ul class="ico-wrap-grid">
					{#each socialExamples as example (example)}
						<li class="ico-wrap-item">
							<SocialIcon type={example} size={24} />
							<code>{example}</code>
						</li>
					{/each}
				</ul>
			</section>
			<section class="ico-wrapper" aria-labelledby="ico-share-title">
				<header class="ico-wrapper-head">
					<h3 class="ico-group-title" id="ico-share-title">ShareIcon</h3>
					<code class="ico-group-source">$lib/features/share/ui/ShareIcon.svelte</code>
				</header>
				<ul class="ico-wrap-grid">
					<li class="ico-wrap-item">
						<ShareIcon class="h-6 w-6" />
						<code>Share / Share2</code>
					</li>
				</ul>
			</section>
		</div>
	</Specimen>

	<p class="ico-hint">
		Обновить каталог после добавления или удаления иконок: <code
			>node scripts/ui-board-icons.mjs</code
		>; проверка актуальности — <code>node scripts/ui-board-icons.mjs --check</code>.
		Namespace-импорты и динамические <code>import()</code> из <code>@lucide/svelte</code> не перечисляются
		— генератор сообщает о них ошибкой. Декоративные inline-SVG (волна, QR, конфетти) иконками не считаются
		и в каталог не входят.
	</p>
</BoardSection>

<style>
	.ico-body {
		display: flex;
		flex-direction: column;
		gap: 26px;
		width: 2160px;
	}
	.ico-summary {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 14px 46px;
		padding-bottom: 18px;
		border-bottom: 1px dashed color-mix(in oklab, var(--foreground) 24%, transparent);
	}
	.ico-metric {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.ico-metric-value {
		font: 800 42px/0.95 var(--ub-mono);
		letter-spacing: -0.05em;
		font-variant-numeric: tabular-nums;
	}
	.ico-metric-label {
		font: 600 10px/1.3 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.ico-caption {
		max-width: 1100px;
		margin: 0;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.ico-caption code,
	.ico-hint code,
	.ico-controls-hint code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.ico-controls {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 14px 24px;
	}
	.ico-size-group {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.ico-controls-label {
		margin-right: 6px;
		font: 600 10px/1 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.ico-size-btn {
		padding: 6px 12px;
		border: 1px solid color-mix(in oklab, var(--foreground) 18%, transparent);
		border-radius: 999px;
		background: transparent;
		color: var(--muted-foreground);
		font: 600 10px/1 var(--ub-mono);
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.ico-size-btn:hover {
		border-color: color-mix(in oklab, var(--primary) 45%, transparent);
		color: var(--foreground);
	}
	.ico-size-btn[aria-pressed='true'] {
		border-color: var(--primary);
		background: color-mix(in oklab, var(--primary) 14%, transparent);
		color: var(--foreground);
	}
	.ico-size-btn:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	.ico-controls-hint {
		font: 500 10px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ico-group {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.ico-group-head {
		display: flex;
		align-items: baseline;
		gap: 12px;
		padding-bottom: 8px;
		border-bottom: 1px solid color-mix(in oklab, var(--foreground) 12%, transparent);
	}
	.ico-group-title {
		margin: 0;
		font: 800 22px/1 var(--ub-mono);
		letter-spacing: -0.01em;
	}
	.ico-group-source {
		font: 500 11px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ico-group-count {
		margin-left: auto;
		font: 700 14px/1 var(--ub-mono);
		font-variant-numeric: tabular-nums;
	}
	.ico-grid {
		--ico-size: 20px;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ico-tile {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 8px;
		min-height: calc(var(--ico-size) + 64px);
		padding: 16px 10px 10px;
		border: 1px solid color-mix(in oklab, var(--foreground) 11%, transparent);
		border-radius: 12px;
		background: color-mix(in oklab, var(--foreground) 2.5%, transparent);
		transition:
			border-color 120ms ease,
			background-color 120ms ease;
	}
	.ico-tile:hover {
		border-color: color-mix(in oklab, var(--primary) 40%, transparent);
		background: color-mix(in oklab, var(--primary) 6%, transparent);
	}
	.ico-glyph {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: calc(var(--ico-size) + 8px);
		color: var(--foreground);
	}
	.ico-name {
		font: 600 10px/1.3 var(--ub-mono);
		letter-spacing: -0.01em;
		color: color-mix(in oklab, var(--foreground) 86%, transparent);
		text-align: center;
		overflow-wrap: anywhere;
	}
	.ico-usage {
		position: absolute;
		top: 6px;
		right: 8px;
		font: 600 9px/1 var(--ub-mono);
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
		opacity: 0.8;
	}
	.ico-sr {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
	.ico-wrappers {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		gap: 20px;
		width: 2160px;
	}
	.ico-wrapper {
		display: flex;
		flex: 1 1 420px;
		flex-direction: column;
		gap: 14px;
		min-width: 420px;
		padding: 16px 18px 18px;
		border: 1px solid color-mix(in oklab, var(--foreground) 12%, transparent);
		border-radius: 14px;
		background: color-mix(in oklab, var(--foreground) 2.5%, transparent);
	}
	.ico-wrapper-head {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding-bottom: 8px;
		border-bottom: 1px dashed color-mix(in oklab, var(--foreground) 18%, transparent);
	}
	.ico-wrap-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ico-wrap-item {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		min-width: 78px;
		padding: 8px 10px;
		border: 1px solid color-mix(in oklab, var(--foreground) 10%, transparent);
		border-radius: 10px;
	}
	.ico-wrap-item code {
		font: 500 9px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.ico-hint {
		max-width: 1100px;
		margin: -28px 0 0;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
</style>
