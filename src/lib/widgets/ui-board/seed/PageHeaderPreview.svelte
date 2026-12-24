<script lang="ts">
	import { Bookmark, ChevronRight, Share2 } from '@lucide/svelte';

	let saved = $state(false);
</script>

<header class="ph">
	<div class="ph-crumbs">
		<span>Главная</span>
		<ChevronRight size={11} aria-hidden="true" />
		<span>Каталог</span>
		<ChevronRight size={11} aria-hidden="true" />
		<span>Тихий океан</span>
	</div>
	<div class="ph-row">
		<div>
			<h2>Тихий океан</h2>
			<p>Алексей Ветров · аудиокнига · 2025</p>
		</div>
		<div class="ph-actions">
			<button
				type="button"
				class="ph-btn"
				class:ph-btn--on={saved}
				aria-pressed={saved}
				onclick={() => (saved = !saved)}
			>
				<Bookmark size={12} aria-hidden="true" />
				{saved ? 'В закладках' : 'В закладки'}
			</button>
			<button type="button" class="ph-btn"
				><Share2 size={12} aria-hidden="true" /> Поделиться</button
			>
		</div>
	</div>
</header>

<style>
	.ph {
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: var(--foreground);
	}
	.ph-crumbs {
		display: flex;
		align-items: center;
		gap: 5px;
		font: 500 9px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ph-crumbs span:last-child {
		color: var(--foreground);
	}
	.ph-row {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px;
		padding-bottom: 10px;
		border-bottom: 1px dashed var(--border);
	}
	.ph h2 {
		margin: 0;
		font-size: 24px;
		line-height: 1.05;
		letter-spacing: -0.035em;
		font-weight: 800;
	}
	.ph p {
		margin: 4px 0 0;
		font-size: 10px;
		color: var(--muted-foreground);
	}
	.ph-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.ph-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 28px;
		padding: 0 10px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		cursor: pointer;
		white-space: nowrap;
	}
	.ph-btn:hover {
		background: var(--accent);
	}
	.ph-btn:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ph-btn--on {
		background: var(--primary);
		color: var(--primary-foreground);
		border-color: transparent;
	}
</style>
