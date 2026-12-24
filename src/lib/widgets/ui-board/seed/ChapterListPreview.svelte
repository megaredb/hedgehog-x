<script lang="ts">
	import { Check, Clock, Heart, Lock, Play } from '@lucide/svelte';

	const chapters = [
		{ n: 5, t: 'Глава 5. Старый маяк', d: '31:20', state: 'done', likes: 128 },
		{ n: 6, t: 'Глава 6. Радиомолчание', d: '29:44', state: 'done', likes: 96 },
		{ n: 7, t: 'Глава 7. Тихий океан', d: '34:05', state: 'current', likes: 142 },
		{ n: 8, t: 'Глава 8. Обратный путь', d: '28:12', state: 'open', likes: 77 },
		{ n: 9, t: 'Глава 9. За горизонтом', d: '31:48', state: 'locked', likes: 0 }
	];
	let current = $state(7);
</script>

<div class="cl" aria-label="chapter-list preview">
	{#each chapters as chapter (chapter.n)}
		<button
			type="button"
			class="cl-row"
			class:cl-row--current={current === chapter.n}
			class:cl-row--locked={chapter.state === 'locked'}
			data-seed-chapter={chapter.n}
			disabled={chapter.state === 'locked'}
			onclick={() => (current = chapter.n)}
		>
			<span class="cl-num">
				{#if chapter.state === 'done'}<Check
						size={11}
						aria-hidden="true"
					/>{:else if chapter.state === 'locked'}<Lock
						size={10}
						aria-hidden="true"
					/>{:else}{chapter.n}{/if}
			</span>
			<span class="cl-main">
				<strong>{chapter.t}</strong>
				<small
					><Clock size={9} aria-hidden="true" />
					{chapter.d}{#if chapter.likes > 0}
						· <Heart size={9} aria-hidden="true" /> {chapter.likes}{/if}</small
				>
			</span>
			<span class="cl-play" aria-hidden="true">
				{#if chapter.state === 'locked'}<Lock size={12} />{:else}<Play size={11} />{/if}
			</span>
		</button>
	{/each}
</div>

<style>
	.cl {
		display: flex;
		flex-direction: column;
		gap: 5px;
		color: var(--foreground);
	}
	.cl-row {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 8px 9px;
		border: 1px solid var(--border);
		border-radius: 9px;
		background: var(--background);
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.cl-row:hover:not(:disabled) {
		background: var(--accent);
	}
	.cl-row:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.cl-row--current {
		border-color: color-mix(in oklab, var(--primary) 48%, var(--border));
		background: color-mix(in oklab, var(--primary) 7%, var(--background));
	}
	.cl-row--locked {
		opacity: 0.55;
		cursor: not-allowed;
	}
	.cl-num {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		flex: none;
		border-radius: 6px;
		background: var(--muted);
		color: var(--muted-foreground);
		font: 700 9px/1 var(--ub-mono);
	}
	.cl-row--current .cl-num {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.cl-main {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
		flex: 1;
	}
	.cl-main strong {
		font-size: 11px;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cl-main small {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font: 500 8.5px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.cl-play {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		flex: none;
		border-radius: 50%;
		border: 1px solid var(--border);
		color: var(--muted-foreground);
	}
	.cl-row--current .cl-play {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
</style>
