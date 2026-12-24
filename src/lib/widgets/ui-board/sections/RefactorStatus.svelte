<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import {
		refactorBaseline,
		refactorFoundation,
		refactorNext,
		refactorSlices,
		type RefactorSliceStatus
	} from '../parts/refactor-progress';
	import { libSveltePaths, routeSveltePaths } from './inventory-parts/sources';

	const productionFiles = [...libSveltePaths, ...routeSveltePaths].filter(
		(path) => !path.startsWith('src/lib/widgets/ui-board/') && !path.startsWith('src/routes/dev/')
	);

	const sliceCounts = $derived.by(() => {
		const counts: Record<string, number> = Object.fromEntries(
			refactorSlices.map((slice) => [slice.id, 0])
		);
		let unassigned = 0;
		for (const file of productionFiles) {
			const slice = refactorSlices.find((candidate) =>
				candidate.prefixes.some((prefix) => file.startsWith(prefix))
			);
			if (!slice) {
				unassigned += 1;
				continue;
			}
			counts[slice.id] = (counts[slice.id] ?? 0) + 1;
		}
		return { counts, unassigned };
	});

	const labels: Record<RefactorSliceStatus, string> = {
		done: 'готово',
		partial: 'частично',
		in_progress: 'в работе',
		todo: 'не начато'
	};

	const completed = $derived(refactorSlices.filter((slice) => slice.status === 'done').length);
	const partial = $derived(refactorSlices.filter((slice) => slice.status === 'partial').length);
	const inProgress = $derived(
		refactorSlices.filter((slice) => slice.status === 'in_progress').length
	);
	const nextSlice = $derived(refactorSlices.find((slice) => slice.id === refactorNext));
</script>

<BoardSection
	id="level-refactor"
	index="REF"
	title="refactor — статус программы"
	subtitle="Один источник правды для того, что уже разложено на самостоятельные компоненты и приведено к общей системе, а что ещё нет. Статус меняется вместе с кодом; пилотный срез — downloads."
>
	<div class="ref-summary">
		<div class="ref-metric">
			<strong>{productionFiles.length}</strong>
			<span>production Svelte-файлов</span>
		</div>
		<div class="ref-metric">
			<strong>{refactorBaseline.svelteLines.toLocaleString('ru-RU')}</strong>
			<span>строк Svelte-кода</span>
		</div>
		<div class="ref-metric">
			<strong>{refactorBaseline.largeFiles}</strong>
			<span>файлов > 500 строк</span>
		</div>
		<div class="ref-metric">
			<strong>{completed} / {refactorSlices.length}</strong>
			<span>срезов закрыто</span>
		</div>
	</div>
	<p class="ref-lede">
		<strong>{refactorBaseline.largeFileLines.toLocaleString('ru-RU')}</strong> строк (53% UI-кода) —
		в
		{refactorBaseline.largeFiles} крупных файлах. Пока закрыто <strong>{completed}</strong>;
		частично — {partial}; в работе — {inProgress}. Следующий шаг:
		{#if nextSlice}
			<strong>{nextSlice.title}</strong>.
		{:else}
			<strong>программа завершена</strong>.
		{/if}
	</p>
	<div class="ref-grid">
		<div class="ref-col">
			<h3>База</h3>
			<ul class="ref-list">
				{#each refactorFoundation as item (item.label)}
					<li>
						<span class="ref-status {item.status}">{labels[item.status]}</span>
						<span>
							<strong>{item.label}</strong>
							<span class="ref-note">{item.note}</span>
						</span>
					</li>
				{/each}
			</ul>
			<p class="ref-rule">
				<strong>Definition of Done среза:</strong> компонент в своём FSD-слое и с публичным API; нет
				route-зависимостей; типизированные props; только токены; дубль удалён; все usage
				мигрированы; тесты + зелёный check/build; на доске есть <code>real</code>-specimen; статус
				ниже обновлён.
			</p>
		</div>
		<div class="ref-col ref-col--wide">
			<h3>Срезы</h3>
			<ul class="ref-list ref-list--slices">
				{#each refactorSlices as slice (slice.id)}
					<li>
						<span class="ref-status {slice.status}">{labels[slice.status]}</span>
						<span class="ref-slice-title"><code>{slice.id}</code> {slice.title}</span>
						<span class="ref-count">{sliceCounts.counts[slice.id] ?? 0} ф.</span>
						{#if slice.note}<span class="ref-note">{slice.note}</span>{/if}
					</li>
				{/each}
			</ul>
			{#if sliceCounts.unassigned > 0}
				<p class="ref-rule">Не распределено по срезам: {sliceCounts.unassigned} файлов.</p>
			{/if}
		</div>
	</div>
	<p class="ref-rule">
		Статус меняется в <code>parts/refactor-progress.ts</code> после каждого принятого среза. Доска dev-only
		и доступна только admin/author; в production — 404.
	</p>
</BoardSection>

<style>
	.ref-summary {
		display: flex;
		flex-wrap: wrap;
		gap: 22px 42px;
	}
	.ref-metric {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.ref-metric strong {
		font: 800 28px/1 var(--ub-mono);
		letter-spacing: -0.04em;
	}
	.ref-metric span {
		font-size: 11px;
		color: var(--muted-foreground);
	}
	.ref-lede {
		max-width: 1250px;
		margin: -22px 0 0;
		font-size: 13px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.ref-lede strong {
		color: var(--foreground);
	}
	.ref-grid {
		display: flex;
		gap: 64px;
		align-items: flex-start;
		flex-wrap: wrap;
		max-width: 1480px;
	}
	.ref-col {
		flex: 1 1 560px;
		min-width: 0;
	}
	.ref-col--wide {
		flex: 1.35 1 760px;
	}
	.ref-col h3 {
		margin: 0 0 14px;
		font: 700 16px/1.2 var(--ub-mono);
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.ref-list {
		display: flex;
		flex-direction: column;
		gap: 9px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ref-list li {
		display: grid;
		grid-template-columns: 96px minmax(0, 1fr);
		gap: 4px 14px;
		align-items: start;
		font-size: 13px;
		line-height: 1.45;
	}
	.ref-list--slices li {
		grid-template-columns: 96px 60px minmax(0, 1fr) 52px;
	}
	.ref-slice-title {
		grid-column: 2;
	}
	.ref-list--slices .ref-slice-title {
		grid-column: 2 / span 2;
	}
	.ref-list--slices .ref-count {
		grid-column: 4;
		text-align: right;
		font: 600 10px/1.5 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ref-list--slices .ref-note {
		grid-column: 2 / -1;
	}
	.ref-status {
		display: inline-flex;
		justify-content: center;
		width: fit-content;
		padding: 2px 6px;
		border: 1px solid currentColor;
		border-radius: 4px;
		font: 700 9px/1.4 var(--ub-mono);
		text-transform: uppercase;
		white-space: nowrap;
	}
	.ref-status.done {
		color: var(--color-success-600, #059669);
	}
	:global(.dark) .ref-status.done {
		color: var(--color-success-400, #34d399);
	}
	.ref-status.partial {
		color: var(--color-warning-600, #d97706);
	}
	:global(.dark) .ref-status.partial {
		color: var(--color-warning-400, #fbbf24);
	}
	.ref-status.in_progress {
		color: var(--color-info-600, #0284c7);
	}
	:global(.dark) .ref-status.in_progress {
		color: var(--color-info-400, #38bdf8);
	}
	.ref-status.todo {
		color: var(--muted-foreground);
	}
	.ref-note {
		display: block;
		color: var(--muted-foreground);
		font-size: 11px;
		line-height: 1.45;
	}
	.ref-rule {
		max-width: 980px;
		margin: 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.ref-rule code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
</style>
