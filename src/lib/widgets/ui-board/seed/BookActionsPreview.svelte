<script lang="ts">
	import { Bookmark, Download, Play, Share2 } from '@lucide/svelte';

	let downloaded = $state(false);
	let shared = $state(false);
	let saved = $state(false);
</script>

<div class="ba">
	<button type="button" class="ba-btn ba-btn--primary"
		><Play size={12} aria-hidden="true" /> Слушать</button
	>
	<button
		type="button"
		class="ba-btn"
		class:ba-btn--on={downloaded}
		onclick={() => (downloaded = !downloaded)}
	>
		<Download size={12} aria-hidden="true" />
		{downloaded ? 'Скачано' : 'Скачать'}
	</button>
	<button type="button" class="ba-btn" class:ba-btn--on={shared} onclick={() => (shared = !shared)}>
		<Share2 size={12} aria-hidden="true" />
		{shared ? 'Ссылка скопирована' : 'Поделиться'}
	</button>
	<button
		type="button"
		class="ba-icon"
		class:ba-icon--on={saved}
		aria-pressed={saved}
		aria-label="В закладки"
		onclick={() => (saved = !saved)}
	>
		<Bookmark size={13} aria-hidden="true" />
	</button>
	<div class="ba-meta">
		<span>book-download</span>
		<span>book-share</span>
		<em>воспроизведение и модалки — на реальной странице</em>
	</div>
</div>

<style>
	.ba {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.ba-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 32px;
		padding: 0 12px;
		border: 1px solid var(--border);
		border-radius: 9px;
		background: var(--background);
		color: var(--foreground);
		font: 600 9.5px/1 var(--ub-mono);
		cursor: pointer;
		white-space: nowrap;
	}
	.ba-btn:hover {
		background: var(--accent);
	}
	.ba-btn:focus-visible,
	.ba-icon:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ba-btn--primary {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.ba-btn--primary:hover {
		background: var(--primary);
		filter: brightness(1.08);
	}
	.ba-btn--on {
		border-color: color-mix(in oklab, var(--primary) 45%, var(--border));
		background: color-mix(in oklab, var(--primary) 12%, var(--background));
	}
	.ba-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border: 1px solid var(--border);
		border-radius: 9px;
		background: var(--background);
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.ba-icon:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ba-icon--on {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.ba-meta {
		display: flex;
		flex-basis: 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font: 600 8px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ba-meta span {
		padding: 3px 5px;
		border: 1px dashed color-mix(in oklab, var(--ub-layer-features) 55%, transparent);
		border-radius: 4px;
		color: var(--ub-layer-features);
	}
	.ba-meta em {
		font-style: normal;
		font-weight: 500;
	}
</style>
