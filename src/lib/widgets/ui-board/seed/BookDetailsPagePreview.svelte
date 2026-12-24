<script lang="ts">
	import { Bookmark, Download, Heart, Play, Share2, SkipBack, SkipForward } from '@lucide/svelte';

	const chapters = [
		{ n: 5, t: 'Старый маяк', d: '31:20', done: true },
		{ n: 6, t: 'Радиомолчание', d: '29:44', done: true },
		{ n: 7, t: 'Тихий океан', d: '34:05', current: true },
		{ n: 8, t: 'Обратный путь', d: '28:12' },
		{ n: 9, t: 'За горизонтом', d: '31:48' }
	];
</script>

<section class="bd" aria-label="pages/book-details preset">
	<div class="bd-chrome">
		<div class="bd-rail" aria-hidden="true">
			<span class="bd-logo">H</span>
			<span class="bd-rail-line"></span><span class="bd-rail-line"></span><span class="bd-rail-line"
			></span>
			<span class="bd-rail-line bd-rail-line--short"></span>
			<span class="bd-rail-spacer"></span>
			<span class="bd-avatar"></span>
		</div>
		<div class="bd-top">
			<div class="bd-crumbs">
				<span>Главная</span><i>/</i><span>Каталог</span><i>/</i><b>Тихий океан</b>
			</div>
			<span class="bd-label">MainLayout · page-header</span>
		</div>
	</div>
	<div class="bd-page">
		<div class="bd-hero">
			<div class="bd-cover">
				<span class="bd-cover-mark">HEDGEHOG.INC</span><strong>Тихий<br />океан</strong><small
					>Алексей Ветров</small
				>
			</div>
			<div class="bd-info">
				<div class="bd-badges">
					<b class="bd-hot">Хит продаж</b><span>Новинка</span><span>Завершена</span><em
						>book-status</em
					>
				</div>
				<h2>Тихий океан</h2>
				<p>Алексей Ветров · цикл «Хроники севера», книга 2</p>
				<div class="bd-chips">
					<span><Heart size={10} aria-hidden="true" /> 12,4 тыс.</span><span>3 206 ч</span><span
						>42 главы</span
					><span>4,8 ★</span><em>book-stats</em>
				</div>
				<div class="bd-btns">
					<b><Play size={11} aria-hidden="true" /> Слушать</b>
					<span><Download size={11} aria-hidden="true" /> Скачать</span>
					<span><Share2 size={11} aria-hidden="true" /> Поделиться</span>
					<span class="bd-square"><Bookmark size={11} aria-hidden="true" /></span>
					<em>book-summary</em>
				</div>
			</div>
		</div>
		<div class="bd-tabs">
			<b>Главы <small>42</small></b><span>Закладки</span><span>Иллюстрации</span><span
				>Обсуждение</span
			><em>book-tabs</em>
		</div>
		<div class="bd-cols">
			<div class="bd-chapters">
				{#each chapters as chapter (chapter.n)}
					<div class="bd-chapter" class:bd-chapter--current={chapter.current}>
						<span class="bd-chapter-n">{chapter.done ? '✓' : chapter.n}</span>
						<strong>{chapter.n}. {chapter.t}</strong>
						<small>{chapter.d}</small>
						<span class="bd-chapter-play"><Play size={9} aria-hidden="true" /></span>
					</div>
				{/each}
				<em class="bd-elabel">chapter-list</em>
			</div>
			<aside class="bd-aside">
				<div class="bd-ad">
					<span class="bd-ad-media">premium</span>
					<div><strong>Слушайте без рекламы</strong><small>Трансляции и чат в подписке</small></div>
					<em>ad-banner</em>
				</div>
				<div class="bd-extra">
					<span class="bd-elabel">pages/* (future) — соседние страницы</span>
					<div class="bd-extra-row"><i></i><span></span></div>
					<div class="bd-extra-row"><i></i><span></span></div>
				</div>
			</aside>
		</div>
	</div>
	<div class="bd-player">
		<span class="bd-player-cover">ТО</span>
		<div class="bd-player-meta">
			<strong>Глава 7. Тихий океан</strong><small>Алексей Ветров</small>
		</div>
		<SkipBack size={13} aria-hidden="true" />
		<span class="bd-player-play"><Play size={12} aria-hidden="true" /></span>
		<SkipForward size={13} aria-hidden="true" />
		<div class="bd-player-bar"><span></span></div>
		<small>12:40 / 34:05</small>
		<em>audio-player</em>
	</div>
</section>

<style>
	.bd {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 8px;
		border-radius: 12px;
		background: color-mix(in oklab, var(--background) 84%, var(--muted));
		color: var(--foreground);
		font-size: 10px;
	}
	.bd-chrome {
		display: flex;
		gap: 8px;
	}
	.bd-rail {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		width: 34px;
		padding: 7px 0;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--card);
		flex: none;
	}
	.bd-logo {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border-radius: 5px;
		background: var(--primary);
		color: var(--primary-foreground);
		font-size: 10px;
		font-weight: 800;
	}
	.bd-rail-line {
		width: 16px;
		height: 4px;
		border-radius: 3px;
		background: var(--muted);
	}
	.bd-rail-line--short {
		width: 10px;
	}
	.bd-rail-spacer {
		flex: 1;
		min-height: 20px;
	}
	.bd-avatar {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--muted);
	}
	.bd-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		flex: 1;
		min-width: 0;
		padding: 0 8px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--card);
	}
	.bd-crumbs {
		display: flex;
		align-items: center;
		gap: 5px;
		font: 500 8.5px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.bd-crumbs i {
		font-style: normal;
		opacity: 0.5;
	}
	.bd-crumbs b {
		color: var(--foreground);
	}
	.bd-label,
	.bd-elabel {
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ub-layer-widgets);
		border: 1px dashed color-mix(in oklab, var(--ub-layer-widgets) 50%, transparent);
		border-radius: 4px;
		padding: 3px 4px;
		white-space: nowrap;
		font-style: normal;
	}
	.bd-page {
		display: flex;
		flex-direction: column;
		gap: 9px;
		padding: 11px 12px;
		border: 1px dashed color-mix(in oklab, var(--ub-layer-pages) 42%, var(--border));
		border-radius: 10px;
		background: color-mix(in oklab, var(--ub-layer-pages) 2.5%, var(--card));
	}
	.bd-hero {
		display: grid;
		grid-template-columns: 128px minmax(0, 1fr);
		gap: 16px;
		align-items: center;
	}
	.bd-cover {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 3px;
		min-height: 168px;
		padding: 10px 10px 10px 16px;
		border-radius: 8px;
		background:
			radial-gradient(120% 80% at 85% 12%, rgb(45 212 191 / 38%), transparent 55%),
			linear-gradient(155deg, #115e59 0%, #0c4a6e 48%, #1e1b4b 100%);
		color: #ecfeff;
		box-shadow: 0 12px 24px rgb(0 0 0 / 24%);
		box-shadow:
			inset 4px 0 0 rgb(0 0 0 / 24%),
			0 12px 24px rgb(0 0 0 / 22%);
	}
	.bd-cover-mark {
		font: 700 6px/1 var(--ub-mono);
		letter-spacing: 0.12em;
		opacity: 0.7;
		margin-bottom: auto;
	}
	.bd-cover strong {
		font-size: 22px;
		line-height: 0.92;
		letter-spacing: -0.04em;
	}
	.bd-cover small {
		font-size: 8px;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		opacity: 0.82;
	}
	.bd-info {
		display: flex;
		flex-direction: column;
		gap: 7px;
		min-width: 0;
	}
	.bd-badges {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 5px;
	}
	.bd-badges span,
	.bd-badges b {
		padding: 3px 6px;
		border-radius: 20px;
		border: 1px solid var(--border);
		background: var(--muted);
		font: 600 8px/1 var(--ub-mono);
	}
	.bd-badges .bd-hot {
		border-color: transparent;
		background: #f59e0b;
		color: #451a03;
	}
	.bd-badges em,
	.bd-chips em,
	.bd-btns em,
	.bd-tabs em,
	.bd-ad em,
	.bd-player em {
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ub-layer-widgets);
		border: 1px dashed color-mix(in oklab, var(--ub-layer-widgets) 50%, transparent);
		border-radius: 4px;
		padding: 3px 4px;
		font-style: normal;
		white-space: nowrap;
	}
	.bd-info h2 {
		margin: 0;
		font-size: 27px;
		line-height: 1;
		font-weight: 850;
		letter-spacing: -0.04em;
	}
	.bd-info > p {
		margin: 0;
		font-size: 9.5px;
		color: var(--muted-foreground);
	}
	.bd-chips {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 5px;
	}
	.bd-chips > span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px 7px;
		border-radius: 20px;
		background: var(--muted);
		font: 600 8.5px/1 var(--ub-mono);
	}
	.bd-btns {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 5px;
	}
	.bd-btns b,
	.bd-btns span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 6px 9px;
		border: 1px solid var(--border);
		border-radius: 7px;
		background: var(--background);
		font: 600 8.5px/1 var(--ub-mono);
		white-space: nowrap;
	}
	.bd-btns b {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bd-btns .bd-square {
		padding: 6px 7px;
		color: var(--muted-foreground);
	}
	.bd-tabs {
		display: flex;
		align-items: center;
		gap: 5px;
		padding-bottom: 7px;
		border-bottom: 1px solid var(--border);
		color: var(--muted-foreground);
		font: 600 9px/1 var(--ub-mono);
	}
	.bd-tabs > b,
	.bd-tabs > span {
		padding: 5px 7px;
		border-radius: 6px;
		white-space: nowrap;
	}
	.bd-tabs > b {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bd-tabs > b small {
		font-size: 7px;
		opacity: 0.72;
	}
	.bd-tabs em {
		margin-left: auto;
	}
	.bd-cols {
		display: grid;
		grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
		gap: 12px;
		align-items: start;
	}
	.bd-chapters {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.bd-chapter {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 6px 7px;
		border: 1px solid var(--border);
		border-radius: 7px;
		background: var(--card);
	}
	.bd-chapter--current {
		border-color: color-mix(in oklab, var(--primary) 44%, var(--border));
		background: color-mix(in oklab, var(--primary) 7%, var(--card));
	}
	.bd-chapter-n {
		display: grid;
		place-items: center;
		width: 17px;
		height: 17px;
		flex: none;
		border-radius: 5px;
		background: var(--muted);
		font: 700 7px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.bd-chapter--current .bd-chapter-n {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bd-chapter strong {
		flex: 1;
		min-width: 0;
		font-size: 9.5px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.bd-chapter small {
		font: 500 8px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.bd-chapter-play {
		display: grid;
		place-items: center;
		width: 19px;
		height: 19px;
		border-radius: 50%;
		border: 1px solid var(--border);
		color: var(--muted-foreground);
	}
	.bd-chapter--current .bd-chapter-play {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bd-elabel {
		align-self: flex-start;
		margin-top: 3px;
	}
	.bd-aside {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.bd-ad {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px;
		border: 1px solid var(--border);
		border-radius: 9px;
		background: var(--card);
		flex-wrap: wrap;
	}
	.bd-ad-media {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		flex: none;
		border-radius: 7px;
		background: linear-gradient(140deg, #1e1b4b, #0c4a6e 55%, #115e59);
		color: #fefce8;
		font: 700 7px/1 var(--ub-mono);
	}
	.bd-ad strong {
		display: block;
		font-size: 9.5px;
	}
	.bd-ad small {
		display: block;
		margin-top: 2px;
		font-size: 8px;
		color: var(--muted-foreground);
	}
	.bd-ad em {
		margin-left: auto;
	}
	.bd-extra {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 8px;
		border: 1px dashed var(--border);
		border-radius: 9px;
	}
	.bd-extra-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.bd-extra-row i {
		width: 24px;
		height: 30px;
		border-radius: 4px;
		background: var(--muted);
		flex: none;
	}
	.bd-extra-row span {
		flex: 1;
		height: 6px;
		border-radius: 3px;
		background: var(--muted);
	}
	.bd-player {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 7px 9px;
		border: 1px solid color-mix(in oklab, var(--ub-layer-widgets) 32%, var(--border));
		border-radius: 9px;
		background: var(--card);
		color: var(--muted-foreground);
	}
	.bd-player-cover {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		flex: none;
		border-radius: 5px;
		background: linear-gradient(150deg, #0f766e, #1e1b4b);
		color: #ecfeff;
		font: 700 7px/1 var(--ub-mono);
	}
	.bd-player-meta {
		min-width: 0;
	}
	.bd-player-meta strong {
		display: block;
		font-size: 8.5px;
		color: var(--foreground);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.bd-player-meta small {
		display: block;
		font-size: 7.5px;
		white-space: nowrap;
	}
	.bd-player-play {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		flex: none;
		border-radius: 50%;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bd-player-bar {
		flex: 1;
		height: 4px;
		border-radius: 3px;
		background: var(--muted);
		overflow: hidden;
	}
	.bd-player-bar span {
		display: block;
		width: 37%;
		height: 100%;
		background: var(--primary);
	}
	.bd-player > small {
		font: 500 7.5px/1 var(--ub-mono);
		white-space: nowrap;
	}
	.bd-player em {
		margin-left: auto;
	}
</style>
