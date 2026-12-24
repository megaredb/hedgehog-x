<script lang="ts">
	import { Bookmark, GalleryHorizontal, MessageCircle, Play } from '@lucide/svelte';

	type TabId = 'chapters' | 'bookmarks' | 'illustrations' | 'discussion';
	const tabs: Array<{ id: TabId; label: string; count: number }> = [
		{ id: 'chapters', label: 'Главы', count: 42 },
		{ id: 'bookmarks', label: 'Закладки', count: 0 },
		{ id: 'illustrations', label: 'Иллюстрации', count: 8 },
		{ id: 'discussion', label: 'Обсуждение', count: 24 }
	];
	let active = $state<TabId>('chapters');
</script>

<section class="bt" aria-label="book-tabs preview">
	<div class="bt-bar" role="tablist" aria-label="Вкладки книги">
		{#each tabs as tab, index (tab.id)}
			<button
				type="button"
				role="tab"
				id={`seed-bt-tab-${tab.id}`}
				aria-selected={active === tab.id}
				aria-controls={`seed-bt-panel-${tab.id}`}
				tabindex={active === tab.id ? 0 : -1}
				class="bt-tab"
				class:bt-tab--on={active === tab.id}
				data-seed-tab={tab.id}
				onclick={() => (active = tab.id)}
				onkeydown={(event) => {
					if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
						event.preventDefault();
						const direction = event.key === 'ArrowRight' ? 1 : -1;
						const next = tabs[(index + direction + tabs.length) % tabs.length];
						active = next.id;
					}
				}}
			>
				<span>{tab.label}</span>
				<small>{tab.count}</small>
			</button>
		{/each}
		<span class="bt-version">Версия: <b>Алексей Ветров</b> ▾</span>
	</div>

	<div class="bt-panels">
		<div
			id="seed-bt-panel-chapters"
			role="tabpanel"
			aria-labelledby="seed-bt-tab-chapters"
			class="bt-panel"
			data-seed-panel="chapters"
			hidden={active !== 'chapters'}
		>
			{#each [{ n: 7, t: 'Глава 7. Тихий океан', d: '34:05' }, { n: 8, t: 'Глава 8. Обратный путь', d: '28:12' }, { n: 9, t: 'Глава 9. За горизонтом', d: '31:48' }] as chapter (chapter.n)}
				<div class="bt-row">
					<span class="bt-num">{chapter.n}</span>
					<span class="bt-title">{chapter.t}</span>
					<small>{chapter.d}</small>
					<span class="bt-play"><Play size={10} aria-hidden="true" /></span>
				</div>
			{/each}
		</div>
		<div
			id="seed-bt-panel-bookmarks"
			role="tabpanel"
			aria-labelledby="seed-bt-tab-bookmarks"
			class="bt-panel bt-panel--empty"
			data-seed-panel="bookmarks"
			hidden={active !== 'bookmarks'}
		>
			<Bookmark size={22} aria-hidden="true" />
			<strong>Закладок пока нет</strong>
			<p>Нажмите на закладку во время прослушивания, чтобы вернуться к любимому месту.</p>
		</div>
		<div
			id="seed-bt-panel-illustrations"
			role="tabpanel"
			aria-labelledby="seed-bt-tab-illustrations"
			class="bt-panel"
			data-seed-panel="illustrations"
			hidden={active !== 'illustrations'}
		>
			<div class="bt-gallery">
				{#each ['from-teal-700 to-indigo-950', 'from-rose-700 to-slate-950', 'from-amber-600 to-stone-950'] as tone, i (tone)}
					<div class="bt-thumb bt-thumb--{i}" aria-hidden="true">
						<span><GalleryHorizontal size={16} /></span>
						<em>Спойлер</em>
					</div>
				{/each}
			</div>
			<p class="bt-hint">
				Спойлер-карточки иллюстраций · свитчер «Показать все» — в узле illustrations-gallery.
			</p>
		</div>
		<div
			id="seed-bt-panel-discussion"
			role="tabpanel"
			aria-labelledby="seed-bt-tab-discussion"
			class="bt-panel"
			data-seed-panel="discussion"
			hidden={active !== 'discussion'}
		>
			<div class="bt-msg">
				<span class="bt-ava">М</span><span
					><b>Марина</b><small>2 часа назад</small>
					<p>Финал главы 7 — это что-то. Слушала на одном дыхании.</p></span
				>
			</div>
			<div class="bt-msg">
				<span class="bt-ava">Д</span><span
					><b>Дмитрий</b><small>вчера</small>
					<p>Атмосфера океана и озвучка идеально совпали.</p></span
				>
			</div>
			<div class="bt-meta">
				<MessageCircle size={11} aria-hidden="true" /> 24 сообщения · открыть панель обсуждения
			</div>
		</div>
	</div>
</section>

<style>
	.bt {
		display: flex;
		flex-direction: column;
		gap: 12px;
		color: var(--foreground);
	}
	.bt-bar {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px;
		padding-bottom: 10px;
		border-bottom: 1px solid var(--border);
	}
	.bt-tab {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 8px 11px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: var(--muted-foreground);
		font: 600 10px/1 var(--ub-mono);
		cursor: pointer;
		white-space: nowrap;
	}
	.bt-tab:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.bt-tab:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.bt-tab small {
		font: 600 8px/1 var(--ub-mono);
		padding: 2px 4px;
		border-radius: 20px;
		background: var(--muted);
		color: var(--muted-foreground);
	}
	.bt-tab--on {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bt-tab--on small {
		background: color-mix(in oklab, var(--primary-foreground) 22%, transparent);
		color: inherit;
	}
	.bt-version {
		margin-left: auto;
		font: 500 8px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.bt-version b {
		color: var(--foreground);
		font-weight: 600;
	}
	.bt-panels {
		min-height: 196px;
	}
	.bt-panel {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.bt-panel[hidden] {
		display: none;
	}
	.bt-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 10px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
	}
	.bt-row:first-child {
		border-color: color-mix(in oklab, var(--primary) 40%, var(--border));
	}
	.bt-num {
		width: 18px;
		font: 700 9px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.bt-title {
		flex: 1;
		min-width: 0;
		font-size: 11px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.bt-row small {
		font: 500 9px/1 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.bt-play {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		flex: none;
		border-radius: 50%;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.bt-panel--empty {
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 196px;
		padding: 18px;
		border: 1px dashed var(--border);
		border-radius: 10px;
		text-align: center;
		color: var(--muted-foreground);
	}
	.bt-panel--empty strong {
		color: var(--foreground);
		font-size: 13px;
	}
	.bt-panel--empty p {
		margin: 0;
		font-size: 9.5px;
		line-height: 1.5;
		max-width: 34ch;
	}
	.bt-gallery {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.bt-thumb {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 108px;
		border-radius: 8px;
		color: rgb(255 255 255 / 80%);
		overflow: hidden;
	}
	.bt-thumb--0 {
		background: linear-gradient(150deg, #0f766e, #1e1b4b);
	}
	.bt-thumb--1 {
		background: linear-gradient(150deg, #9f1239, #020617);
	}
	.bt-thumb--2 {
		background: linear-gradient(150deg, #b45309, #1c1917);
	}
	.bt-thumb span {
		opacity: 0.7;
	}
	.bt-thumb em {
		position: absolute;
		bottom: 6px;
		left: 6px;
		padding: 3px 5px;
		border-radius: 4px;
		background: rgb(0 0 0 / 55%);
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		font-style: normal;
	}
	.bt-hint {
		margin: 2px 0 0;
		font-size: 9px;
		color: var(--muted-foreground);
	}
	.bt-msg {
		display: flex;
		gap: 8px;
		padding: 8px 9px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
	}
	.bt-ava {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		flex: none;
		border-radius: 50%;
		background: color-mix(in oklab, var(--primary) 22%, var(--background));
		font: 700 9px/1 var(--ub-mono);
	}
	.bt-msg b {
		font-size: 10px;
	}
	.bt-msg small {
		margin-left: 6px;
		font-size: 8px;
		color: var(--muted-foreground);
	}
	.bt-msg p {
		margin: 3px 0 0;
		font-size: 10px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
	.bt-meta {
		display: flex;
		align-items: center;
		gap: 5px;
		margin-top: 2px;
		font: 500 8.5px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
</style>
