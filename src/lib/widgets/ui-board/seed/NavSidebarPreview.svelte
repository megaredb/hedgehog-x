<script lang="ts">
	import { Bookmark, Clock, Crown, Library, Radio, Search, Settings } from '@lucide/svelte';

	let active = $state('catalog');
</script>

<nav class="ns" aria-label="nav-sidebar preview">
	<div class="ns-brand">
		<span class="ns-logo">H</span>
		<span><strong>HEDGEHOG.INC</strong><small>аудиокниги</small></span>
	</div>
	<button type="button" class="ns-search"
		><Search size={13} aria-hidden="true" /><span>Найти книгу…</span></button
	>
	<span class="ns-group">Навигация</span>
	<ul class="ns-list">
		<li>
			<button
				type="button"
				class="ns-item"
				class:ns-item--on={active === 'catalog'}
				onclick={() => (active = 'catalog')}
			>
				<Library size={14} aria-hidden="true" />
				<span>Каталог</span>
			</button>
		</li>
		<li>
			<button
				type="button"
				class="ns-item"
				class:ns-item--on={active === 'broadcasts'}
				onclick={() => (active = 'broadcasts')}
			>
				<Radio size={14} aria-hidden="true" />
				<span>Трансляции</span>
				<em class="ns-live">live</em>
			</button>
		</li>
		<li>
			<button
				type="button"
				class="ns-item"
				class:ns-item--on={active === 'subscription'}
				onclick={() => (active = 'subscription')}
			>
				<Crown size={14} aria-hidden="true" />
				<span>Подписка</span>
			</button>
		</li>
		<li>
			<button
				type="button"
				class="ns-item"
				class:ns-item--on={active === 'bookmarks'}
				onclick={() => (active = 'bookmarks')}
			>
				<Bookmark size={14} aria-hidden="true" />
				<span>Закладки</span>
			</button>
		</li>
		<li>
			<button
				type="button"
				class="ns-item"
				class:ns-item--on={active === 'history'}
				onclick={() => (active = 'history')}
			>
				<Clock size={14} aria-hidden="true" />
				<span>История</span>
			</button>
		</li>
	</ul>
	<div class="ns-foot">
		<button type="button" class="ns-item"
			><Settings size={14} aria-hidden="true" /><span>Настройки</span></button
		>
		<div class="ns-user">
			<span class="ns-avatar">АК</span>
			<span><strong>Алексей К.</strong><small>Подписка активна</small></span>
		</div>
	</div>
</nav>

<style>
	.ns {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-height: 290px;
		font-size: 11px;
		color: var(--foreground);
	}
	.ns-brand {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.ns-brand strong {
		display: block;
		font-size: 11px;
		letter-spacing: 0.04em;
	}
	.ns-brand small {
		display: block;
		color: var(--muted-foreground);
		font-size: 9px;
	}
	.ns-logo {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 8px;
		background: var(--primary);
		color: var(--primary-foreground);
		font-weight: 800;
		font-size: 15px;
	}
	.ns-search {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 7px 9px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--muted-foreground);
		font: inherit;
		font-size: 10px;
		cursor: pointer;
	}
	.ns-group {
		font: 700 8px/1 var(--ub-mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.ns-list {
		display: flex;
		flex-direction: column;
		gap: 3px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ns-item {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 7px 9px;
		border: 0;
		border-radius: 7px;
		background: transparent;
		color: var(--muted-foreground);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.ns-item:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ns-item:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ns-item--on {
		background: color-mix(in oklab, var(--primary) 15%, transparent);
		color: var(--foreground);
		font-weight: 600;
	}
	.ns-live {
		margin-left: auto;
		padding: 2px 5px;
		border-radius: 20px;
		background: color-mix(in oklab, #ef4444 16%, transparent);
		color: #ef4444;
		font: 700 8px/1 var(--ub-mono);
		font-style: normal;
	}
	.ns-foot {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: auto;
		padding-top: 10px;
		border-top: 1px solid var(--border);
	}
	.ns-user {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px;
		border-radius: 9px;
		background: var(--muted);
	}
	.ns-avatar {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: color-mix(in oklab, var(--primary) 24%, var(--background));
		color: var(--foreground);
		font: 700 9px/1 var(--ub-mono);
	}
	.ns-user strong {
		display: block;
		font-size: 10px;
	}
	.ns-user small {
		display: block;
		font-size: 8.5px;
		color: var(--muted-foreground);
	}
</style>
