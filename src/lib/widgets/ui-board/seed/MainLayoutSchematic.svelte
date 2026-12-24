<script lang="ts">
	const nav = ['Каталог', 'Трансляции', 'Подписка', 'Закладки', 'Настройки'];
</script>

<div class="ml" aria-label="Схема MainLayout">
	<aside class="ml-side">
		<span class="ml-tag">nav-sidebar</span>
		<div class="ml-brand">
			<span class="ml-logo">H</span>
			<span><strong>HEDGEHOG.INC</strong><small>аудиокниги</small></span>
		</div>
		<div class="ml-nav">
			{#each nav as item (item)}
				<span class="ml-nav-item">{item}</span>
			{/each}
		</div>
	</aside>
	<div class="ml-content">
		<div class="ml-crumbs">
			<span>Главная</span><span>/</span><span>Каталог</span><span>/</span><span class="ml-cur">
				Тихий океан
			</span>
			<span class="ml-tag">breadcrumbs</span>
		</div>
		<div class="ml-header">
			<div>
				<strong>Тихий океан</strong>
				<small>Алексей Ветров · 2025</small>
			</div>
			<span class="ml-tag">page-header</span>
		</div>
		<div class="ml-slot">
			<span class="ml-tag">page slot</span>
			<div class="ml-slot-inner">
				<div class="ml-hero">
					<span class="ml-cover"><small>BookCover</small></span>
					<div class="ml-hero-text">
						<strong>book-summary</strong>
						<span></span><span></span><span class="short"></span>
						<div class="ml-chips"><b>♥ 12,4 тыс.</b><b>3 206 ч</b><b>42 главы</b></div>
					</div>
				</div>
				<div class="ml-tabs">
					<b>Главы</b><span>Закладки</span><span>Иллюстрации</span><span>Обсуждение</span>
				</div>
				<div class="ml-lines">
					{#each [0, 1, 2, 3] as i (i)}
						<div class="ml-line"><i>{i + 1}</i><span></span><em></em></div>
					{/each}
				</div>
			</div>
		</div>
	</div>
	<div class="ml-player">
		<span class="ml-tag">audio-player</span>
		<div class="ml-player-track">
			<span class="ml-player-cover"></span>
			<span><strong>Глава 7. Тихий океан</strong><small>Алексей Ветров</small></span>
		</div>
		<span class="ml-player-btn">‹</span>
		<span class="ml-player-btn ml-player-play">▶</span>
		<span class="ml-player-btn">›</span>
		<div class="ml-player-progress"><span></span></div>
		<small class="ml-player-time">12:40 / 34:05</small>
	</div>
</div>

<style>
	.ml {
		display: grid;
		grid-template-columns: 176px minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 10px;
		padding: 10px;
		border-radius: 12px;
		background: color-mix(in oklab, var(--background) 82%, var(--muted));
		font-size: 10px;
		line-height: 1.25;
		color: var(--foreground);
	}
	.ml-tag {
		align-self: flex-start;
		font: 700 7.5px/1 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ub-layer-app);
		border: 1px dashed color-mix(in oklab, var(--ub-layer-app) 55%, transparent);
		border-radius: 4px;
		padding: 3px 4px;
		white-space: nowrap;
	}
	.ml-side {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 10px;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: var(--card);
	}
	.ml-brand {
		display: flex;
		align-items: center;
		gap: 7px;
	}
	.ml-brand strong {
		display: block;
		font-size: 9px;
		letter-spacing: 0.04em;
	}
	.ml-brand small {
		display: block;
		color: var(--muted-foreground);
		font-size: 8px;
	}
	.ml-logo {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 6px;
		background: var(--primary);
		color: var(--primary-foreground);
		font-weight: 800;
		font-size: 12px;
	}
	.ml-nav {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.ml-nav-item {
		padding: 6px 8px;
		border-radius: 6px;
		background: color-mix(in oklab, var(--muted) 68%, transparent);
		color: var(--muted-foreground);
		font-size: 9px;
	}
	.ml-nav-item:first-child {
		background: color-mix(in oklab, var(--primary) 16%, transparent);
		color: var(--foreground);
		font-weight: 600;
	}
	.ml-content {
		display: flex;
		flex-direction: column;
		gap: 9px;
		min-width: 0;
	}
	.ml-crumbs {
		display: flex;
		align-items: center;
		gap: 5px;
		padding: 7px 10px;
		border: 1px solid var(--border);
		border-radius: 8px;
		color: var(--muted-foreground);
		font-size: 9px;
	}
	.ml-crumbs .ml-tag {
		margin-left: auto;
		color: var(--ub-layer-shared);
		border-color: color-mix(in oklab, var(--ub-layer-shared) 55%, transparent);
	}
	.ml-cur {
		color: var(--foreground);
		font-weight: 600;
	}
	.ml-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
		padding: 9px 10px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--card);
	}
	.ml-header strong {
		display: block;
		font-size: 13px;
		letter-spacing: -0.02em;
	}
	.ml-header small {
		display: block;
		margin-top: 2px;
		color: var(--muted-foreground);
		font-size: 8.5px;
	}
	.ml-slot {
		display: flex;
		flex-direction: column;
		gap: 6px;
		flex: 1;
		padding: 9px;
		border: 1px dashed color-mix(in oklab, var(--ub-layer-pages) 55%, var(--border));
		border-radius: 10px;
		background: color-mix(in oklab, var(--ub-layer-pages) 4%, var(--card));
	}
	.ml-slot > .ml-tag {
		color: var(--ub-layer-pages);
		border-color: color-mix(in oklab, var(--ub-layer-pages) 55%, transparent);
	}
	.ml-slot-inner {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.ml-hero {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.ml-cover {
		display: flex;
		align-items: flex-end;
		width: 76px;
		height: 100px;
		flex: none;
		padding: 7px;
		border-radius: 6px;
		background: linear-gradient(150deg, #0f766e, #0c4a6e 55%, #1e1b4b);
		color: #ecfeff;
		box-shadow: 0 5px 14px rgb(0 0 0 / 22%);
	}
	.ml-cover small {
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.85;
	}
	.ml-hero-text {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		flex: 1;
	}
	.ml-hero-text strong {
		font-size: 11px;
	}
	.ml-hero-text > span {
		display: block;
		height: 6px;
		border-radius: 4px;
		background: var(--muted);
		width: 86%;
	}
	.ml-hero-text > span.short {
		width: 54%;
	}
	.ml-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.ml-chips b {
		font: 600 8px/1 var(--ub-mono);
		padding: 4px 6px;
		border-radius: 20px;
		background: var(--muted);
	}
	.ml-tabs {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid var(--border);
		padding-bottom: 6px;
		font-size: 8.5px;
		color: var(--muted-foreground);
	}
	.ml-tabs b,
	.ml-tabs span {
		padding: 4px 7px;
		border-radius: 5px;
	}
	.ml-tabs b {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.ml-lines {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.ml-line {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 8px;
		border-radius: 6px;
		background: var(--card);
		border: 1px solid var(--border);
	}
	.ml-line i {
		font: 700 8px/1 var(--ub-mono);
		color: var(--muted-foreground);
		font-style: normal;
	}
	.ml-line span {
		height: 6px;
		flex: 1;
		border-radius: 4px;
		background: var(--muted);
	}
	.ml-line em {
		width: 22px;
		height: 6px;
		border-radius: 4px;
		background: color-mix(in oklab, var(--muted-foreground) 30%, transparent);
	}
	.ml-player {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border: 1px solid color-mix(in oklab, var(--ub-layer-widgets) 32%, var(--border));
		border-radius: 10px;
		background: var(--card);
	}
	.ml-player .ml-tag {
		color: var(--ub-layer-widgets);
		border-color: color-mix(in oklab, var(--ub-layer-widgets) 55%, transparent);
	}
	.ml-player-track {
		display: flex;
		align-items: center;
		gap: 7px;
		min-width: 150px;
	}
	.ml-player-cover {
		width: 24px;
		height: 24px;
		flex: none;
		border-radius: 5px;
		background: linear-gradient(150deg, #0f766e, #1e1b4b);
	}
	.ml-player-track strong {
		display: block;
		font-size: 8.5px;
	}
	.ml-player-track small {
		display: block;
		font-size: 7.5px;
		color: var(--muted-foreground);
	}
	.ml-player-btn {
		color: var(--muted-foreground);
		font-size: 11px;
		line-height: 1;
	}
	.ml-player-play {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--primary);
		color: var(--primary-foreground);
		font-size: 9px;
		flex: none;
	}
	.ml-player-progress {
		flex: 1;
		height: 4px;
		border-radius: 3px;
		background: var(--muted);
		overflow: hidden;
	}
	.ml-player-progress span {
		display: block;
		width: 37%;
		height: 100%;
		background: var(--primary);
	}
	.ml-player-time {
		font: 500 8px/1 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}
</style>
