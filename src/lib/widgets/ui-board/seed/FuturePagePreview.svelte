<script lang="ts">
	import { ArrowRight, Blocks, Plus } from '@lucide/svelte';

	const ideas = [
		{ title: 'Каталог', hint: 'фильтры, жанры, сортировка' },
		{ title: 'Трансляции', hint: 'live / replay, чат' },
		{ title: 'Подписка', hint: 'тарифы и статус' }
	];
</script>

<section class="fp" aria-label="future page slot preview">
	<header class="fp-head">
		<span class="fp-badge"><Blocks size={12} aria-hidden="true" /> pages/* (future)</span>
		<span class="fp-slot">page slot → MainLayout</span>
	</header>
	<div class="fp-grid">
		{#each ideas as idea (idea.title)}
			<article class="fp-card">
				<div class="fp-ghost" aria-hidden="true">
					<span></span><span></span><span class="short"></span>
				</div>
				<strong>{idea.title}</strong>
				<small>{idea.hint}</small>
				<span class="fp-arrow"><ArrowRight size={12} aria-hidden="true" /></span>
			</article>
		{/each}
		<article class="fp-card fp-card--add">
			<span class="fp-add-icon"><Plus size={16} aria-hidden="true" /></span>
			<strong>Будущая страница</strong>
			<small>добавьте маршрут и манифест разложения</small>
		</article>
	</div>
	<p class="fp-note">
		Слот страницы в MainLayout: страница получает хлебные крошки и плеер, а контент остаётся в её
		узле.
	</p>
</section>

<style>
	.fp {
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: var(--foreground);
	}
	.fp-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	.fp-badge {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 700 9px/1 var(--ub-mono);
		color: var(--ub-layer-pages);
	}
	.fp-slot {
		font: 500 8px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.fp-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.fp-card {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 9px;
		border: 1px dashed color-mix(in oklab, var(--ub-layer-pages) 36%, var(--border));
		border-radius: 10px;
		background: color-mix(in oklab, var(--ub-layer-pages) 3%, var(--background));
		color: var(--foreground);
	}
	.fp-arrow {
		position: absolute;
		top: 9px;
		right: 9px;
		display: inline-flex;
		color: var(--muted-foreground);
	}
	.fp-add-icon {
		display: inline-flex;
		color: var(--muted-foreground);
	}
	.fp-ghost {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-bottom: 4px;
		padding: 7px;
		border-radius: 7px;
		background: var(--muted);
	}
	.fp-ghost span {
		height: 5px;
		border-radius: 3px;
		background: color-mix(in oklab, var(--muted-foreground) 22%, transparent);
	}
	.fp-ghost span.short {
		width: 48%;
	}
	.fp-card strong {
		font-size: 11px;
	}
	.fp-card small {
		font-size: 8.5px;
		line-height: 1.4;
		color: var(--muted-foreground);
	}
	.fp-card--add {
		align-items: center;
		justify-content: center;
		text-align: center;
		min-height: 118px;
		color: var(--muted-foreground);
	}
	.fp-card--add strong {
		color: var(--foreground);
	}
	.fp-note {
		margin: 0;
		font-size: 9px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
</style>
