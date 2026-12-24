<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import FrameCell from './page-parts/FrameCell.svelte';
	import { createFrameThemeSrc } from './page-parts/frame-theme.svelte';
	import { CUSTOM_RULES, THRESHOLD_PAIRS, WIDTH_BREAKPOINTS } from './viewport-parts/breakpoints';

	const frameSrc = createFrameThemeSrc();
</script>

<BoardSection
	id="level-breakpoints"
	index="15"
	title="breakpoints — пороги вёрстки и live-кадры"
	subtitle="Tailwind v4 по умолчанию (sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536) и все кастомные @media, matchMedia и произвольные варианты из src. Каждый порог подтверждён исходником, а ключевые — computed-стилями Playwright в реальных iframe."
>
	<p class="bp-lede">
		Порог — это не только Tailwind-класс. Ниже собраны ширины, ландшафтные и высотные правила, а
		затем — пары iframe по обе стороны порога: ширина iframe равна проверяемой (например 1023 и
		1024), поэтому
		<code>@media</code> срабатывают по-настоящему. <code>pointer-events: none</code> и
		<code>loading="lazy"</code> наследуются от FrameCell.
	</p>

	<div class="bp-stack">
		<section class="bp-block" aria-labelledby="bp-width-title">
			<h3 class="bp-block-title" id="bp-width-title">ширина · Tailwind v4 defaults</h3>
			<table class="bp-table">
				<thead>
					<tr>
						<th scope="col">порог</th>
						<th scope="col">@media</th>
						<th scope="col">что переключается</th>
						<th scope="col">файлы / подтверждение</th>
					</tr>
				</thead>
				<tbody>
					{#each WIDTH_BREAKPOINTS as bp (bp.id)}
						<tr>
							<th scope="row">
								<code class="bp-id">{bp.id}</code>
								<span class="bp-px">{bp.minWidth}px · {bp.rem}</span>
							</th>
							<td><code>min-width: {bp.minWidth}px</code></td>
							<td>
								<ul class="bp-list">
									{#each bp.shifts as shift (shift)}
										<li>{shift}</li>
									{/each}
								</ul>
							</td>
							<td>
								<ul class="bp-list bp-list--sources">
									{#each bp.sources as source (source)}
										<li><code>{source}</code></li>
									{/each}
								</ul>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>

		<section class="bp-block" aria-labelledby="bp-rules-title">
			<h3 class="bp-block-title" id="bp-rules-title">
				ориентация, высота и точечные правила (не Tailwind-пороги)
			</h3>
			<div class="bp-rules">
				{#each CUSTOM_RULES as rule (rule.id)}
					<article class="bp-rule">
						<code class="bp-rule-query">{rule.query}</code>
						<p class="bp-rule-when">{rule.when}</p>
						<p class="bp-rule-effect">{rule.effect}</p>
						<code class="bp-rule-source">{rule.source}</code>
					</article>
				{/each}
			</div>
		</section>

		<section class="bp-block" aria-labelledby="bp-pairs-title">
			<h3 class="bp-block-title" id="bp-pairs-title">пороги вживую · 1px до и после</h3>
			<p class="bp-hint">
				Слева — ширина на 1px ниже порога, справа — сам порог. Внутри iframe те же страницы, что
				видит пользователь; подписи фиксируют computed, снятый Playwright в этих viewport.
			</p>
			<div class="bp-pairs">
				{#each THRESHOLD_PAIRS as pair (pair.id)}
					<article class="bp-pair">
						<header class="bp-pair-head">
							<span class="bp-pair-title"
								>{pair.before.width} → {pair.after.width} · {pair.breakpoint} · {pair.path}</span
							>
							<p class="bp-pair-evidence">{pair.evidence}</p>
						</header>
						<div class="bp-pair-row">
							<FrameCell
								path={pair.path}
								src={frameSrc(pair.path)}
								label={pair.before.label}
								width={pair.before.width}
								height={pair.height}
								variant="desktop"
							/>
							<FrameCell
								path={pair.path}
								src={frameSrc(pair.path)}
								label={pair.after.label}
								width={pair.after.width}
								height={pair.height}
								variant="desktop"
							/>
						</div>
					</article>
				{/each}
			</div>
		</section>

		<p class="bp-foot">
			Проверка: Playwright (Chromium) загружал реальные маршруты и измерял
			<code>innerWidth</code>/<code>innerHeight</code> и <code>getComputedStyle</code> на 639/640,
			767/768, 1023/1024, 1279/1280, а также <code>matchMedia</code> для landscape/height-правил.
			Пути к правилам — относительно <code>src/</code>. 2xl (1536px) в исходниках не используется;
			<code>min-[360px]</code>
			(OnlineCard) и admin-правила отмечены по коду: доска открыта гостем.
		</p>
	</div>
</BoardSection>

<style>
	.bp-lede {
		max-width: 980px;
		margin: -30px 0 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.bp-lede code,
	.bp-foot code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.bp-stack {
		display: flex;
		flex-direction: column;
		gap: 48px;
		width: max-content;
	}
	.bp-block {
		display: flex;
		flex-direction: column;
		gap: 14px;
		width: 1540px;
	}
	.bp-block-title {
		margin: 0;
		font: 700 11px/1.5 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--foreground);
	}
	.bp-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 12px;
		line-height: 1.55;
	}
	.bp-table th,
	.bp-table td {
		padding: 10px 12px;
		vertical-align: top;
		text-align: left;
		border-top: 1px solid color-mix(in oklab, var(--foreground) 16%, transparent);
	}
	.bp-table thead th {
		padding-top: 6px;
		font: 600 10px/1.4 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
		border-top: 0;
	}
	.bp-table tbody th {
		font-weight: 600;
	}
	.bp-table tbody tr:last-child th,
	.bp-table tbody tr:last-child td {
		border-bottom: 1px solid color-mix(in oklab, var(--foreground) 16%, transparent);
	}
	.bp-table th:nth-child(1) {
		width: 118px;
	}
	.bp-table th:nth-child(2) {
		width: 168px;
	}
	.bp-table th:nth-child(3) {
		width: 640px;
	}
	.bp-table code {
		font-family: var(--ub-mono);
		font-size: 11px;
	}
	.bp-id {
		display: block;
		font-size: 18px !important;
		font-weight: 700;
		line-height: 1.1;
		color: var(--foreground);
	}
	.bp-px {
		display: block;
		margin-top: 4px;
		font: 500 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.bp-list {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 0;
		padding-left: 14px;
	}
	.bp-list--sources li::marker {
		color: color-mix(in oklab, var(--foreground) 35%, transparent);
	}
	.bp-list--sources code {
		font-size: 10px;
		line-height: 1.55;
		overflow-wrap: anywhere;
		color: var(--muted-foreground);
	}
	.bp-rules {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px 18px;
	}
	.bp-rule {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 13px 15px;
		border: 1px solid var(--border);
		border-radius: 12px;
		background: color-mix(in oklab, var(--card) 62%, transparent);
	}
	.bp-rule-query {
		font: 600 11px/1.5 var(--ub-mono);
		color: var(--foreground);
		overflow-wrap: anywhere;
	}
	.bp-rule-when {
		margin: 0;
		font: 600 10px/1.4 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.bp-rule-effect {
		margin: 0;
		font-size: 12px;
		line-height: 1.6;
		color: var(--foreground);
	}
	.bp-rule-source {
		font: 500 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
		overflow-wrap: anywhere;
	}
	.bp-hint {
		max-width: 90ch;
		margin: 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.bp-pairs {
		display: flex;
		flex-direction: column;
		gap: 36px;
		width: max-content;
	}
	.bp-pair {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.bp-pair-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
		max-width: 1300px;
	}
	.bp-pair-title {
		font: 700 11px/1.5 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--foreground);
		white-space: nowrap;
	}
	.bp-pair-evidence {
		margin: 0;
		max-width: 95ch;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.bp-pair-row {
		display: flex;
		align-items: flex-start;
		gap: 24px;
		width: max-content;
	}
	.bp-foot {
		max-width: 960px;
		margin: -20px 0 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
</style>
