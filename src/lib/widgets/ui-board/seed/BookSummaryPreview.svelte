<script lang="ts">
	import { Bookmark, Clock, Download, Headphones, Heart, Play, Share2, Star } from '@lucide/svelte';

	let listened = $state(false);
	let downloaded = $state(false);
	let shared = $state(false);
</script>

<section class="bs" aria-label="book-summary preview">
	<div class="bs-cover" aria-label="BookCover">
		<span class="bs-spine"></span>
		<span class="bs-cover-mark">HEDGEHOG.INC</span>
		<span class="bs-cover-title">Тихий<br />океан</span>
		<span class="bs-cover-author">Алексей Ветров</span>
		<span class="bs-cover-tag">BookCover</span>
	</div>
	<div class="bs-main">
		<div class="bs-badges">
			<span class="bs-badge bs-badge--hot">Хит продаж</span>
			<span class="bs-badge">2025</span>
			<span class="bs-part">BookStatusBadge</span>
		</div>
		<div>
			<h2>Тихий океан</h2>
			<p class="bs-author">Алексей Ветров · цикл «Хроники севера», книга 2</p>
			<span class="bs-part bs-part--inline">BookTitle</span>
		</div>
		<p class="bs-desc">
			Дальний рейс, радиомолчание и голос, который помнит больше, чем весь экипаж. Вторая книга
			цикла о людях, потерявших берег.
		</p>
		<div class="bs-stats" aria-label="BookStatsChips">
			<span><Heart size={11} aria-hidden="true" /> 12,4 тыс.</span>
			<span><Clock size={11} aria-hidden="true" /> 3 206 ч</span>
			<span><Headphones size={11} aria-hidden="true" /> 42 главы</span>
			<span><Star size={11} aria-hidden="true" /> 4,8</span>
			<em class="bs-part">BookStatsChips</em>
		</div>
		<div class="bs-actions" aria-label="book actions">
			<button type="button" class="bs-btn bs-btn--primary" onclick={() => (listened = !listened)}>
				<Play size={12} aria-hidden="true" />
				{listened ? 'Продолжить' : 'Слушать'}
			</button>
			<button type="button" class="bs-btn" onclick={() => (downloaded = !downloaded)}>
				<Download size={12} aria-hidden="true" />
				{downloaded ? 'Скачано' : 'Скачать'}
			</button>
			<button type="button" class="bs-btn" onclick={() => (shared = !shared)}>
				<Share2 size={12} aria-hidden="true" />
				{shared ? 'Ссылка скопирована' : 'Поделиться'}
			</button>
			<button type="button" class="bs-icon" aria-label="В закладки"
				><Bookmark size={13} aria-hidden="true" /></button
			>
			<em class="bs-part">book-download / book-share</em>
		</div>
	</div>
</section>

<style>
	.bs {
		display: grid;
		grid-template-columns: 168px minmax(0, 1fr);
		gap: 20px;
		align-items: start;
		color: var(--foreground);
	}
	.bs-cover {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 4px;
		min-height: 232px;
		padding: 14px 14px 14px 20px;
		border-radius: 10px;
		background:
			radial-gradient(120% 80% at 85% 12%, rgb(45 212 191 / 40%), transparent 55%),
			linear-gradient(155deg, #115e59 0%, #0c4a6e 48%, #1e1b4b 100%);
		color: #ecfeff;
		box-shadow: 0 16px 30px rgb(0 0 0 / 28%);
		overflow: hidden;
	}
	.bs-spine {
		position: absolute;
		inset: 0 auto 0 0;
		width: 12px;
		background: linear-gradient(90deg, rgb(0 0 0 / 38%), rgb(255 255 255 / 10%));
	}
	.bs-cover-mark {
		position: absolute;
		top: 12px;
		left: 20px;
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.14em;
		opacity: 0.72;
	}
	.bs-cover-title {
		font-size: 27px;
		line-height: 0.92;
		font-weight: 850;
		letter-spacing: -0.04em;
	}
	.bs-cover-author {
		font-size: 9px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		opacity: 0.84;
	}
	.bs-cover-tag {
		position: absolute;
		right: 10px;
		bottom: 10px;
		font: 700 7px/1 var(--ub-mono);
		opacity: 0.6;
	}
	.bs-main {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}
	.bs-badges {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}
	.bs-badge {
		padding: 4px 7px;
		border: 1px solid var(--border);
		border-radius: 20px;
		background: var(--muted);
		font: 600 8.5px/1 var(--ub-mono);
	}
	.bs-badge--hot {
		border-color: transparent;
		background: #f59e0b;
		color: #451a03;
	}
	.bs-part {
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ub-layer-widgets);
		border: 1px dashed color-mix(in oklab, var(--ub-layer-widgets) 55%, transparent);
		padding: 3px 4px;
		border-radius: 4px;
		font-style: normal;
		white-space: nowrap;
	}
	.bs-part--inline {
		margin-left: 6px;
		vertical-align: middle;
	}
	.bs h2 {
		margin: 0;
		font-size: 27px;
		line-height: 1;
		font-weight: 850;
		letter-spacing: -0.035em;
	}
	.bs-author {
		margin: 6px 0 0;
		font-size: 10px;
		color: var(--muted-foreground);
	}
	.bs-desc {
		margin: 0;
		font-size: 10.5px;
		line-height: 1.55;
		color: var(--muted-foreground);
		max-width: 52ch;
	}
	.bs-stats {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}
	.bs-stats > span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 8px;
		border-radius: 20px;
		background: var(--muted);
		font: 600 9px/1 var(--ub-mono);
		white-space: nowrap;
	}
	.bs-actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}
	.bs-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 30px;
		padding: 0 11px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		cursor: pointer;
		white-space: nowrap;
	}
	.bs-btn:hover {
		background: var(--accent);
	}
	.bs-btn:focus-visible,
	.bs-icon:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.bs-btn--primary {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bs-btn--primary:hover {
		filter: brightness(1.08);
		background: var(--primary);
	}
	.bs-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 30px;
		height: 30px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.bs-icon:hover {
		background: var(--accent);
		color: var(--foreground);
	}
</style>
