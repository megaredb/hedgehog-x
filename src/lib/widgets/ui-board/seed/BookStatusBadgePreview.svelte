<div class="bst">
	<div class="bst-row">
		<span class="bst-badge bst-badge--hot">Хит продаж</span>
		<span class="bst-badge bst-badge--new">Новинка</span>
		<span class="bst-badge bst-badge--done">Завершена</span>
	</div>
	<div class="bst-row">
		<span class="bst-badge bst-badge--soft">18+</span>
		<span class="bst-badge bst-badge--soft">2025</span>
		<span class="bst-badge bst-badge--soft">4,8 ★</span>
	</div>
	<p class="bst-note">BookStatusBadge: тон, иконка и текст — из статуса книги; слой entities.</p>
</div>

<style>
	.bst {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.bst-row {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.bst-badge {
		font: 600 9px/1 var(--ub-mono);
		padding: 5px 8px;
		border-radius: 20px;
		border: 1px solid var(--border);
		white-space: nowrap;
	}
	.bst-badge--hot {
		border-color: transparent;
		background: #f59e0b;
		color: #451a03;
	}
	.bst-badge--new {
		border-color: transparent;
		background: #0ea5e9;
		color: #082f49;
	}
	.bst-badge--done {
		border-color: transparent;
		background: #10b981;
		color: #022c22;
	}
	.bst-badge--soft {
		background: var(--muted);
		color: var(--foreground);
	}
	.bst-note {
		margin: 0;
		font-size: 9px;
		line-height: 1.5;
		color: var(--muted-foreground);
	}
</style>
