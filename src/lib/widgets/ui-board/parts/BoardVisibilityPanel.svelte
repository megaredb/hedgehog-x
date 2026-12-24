<script lang="ts">
	import { Eye, EyeOff } from '@lucide/svelte';
	import { boardSectionRank } from './board-layers';
	import {
		boardNodes,
		boardRegistry,
		boardVisibility,
		countHiddenBoardNodes,
		isBoardNodeEffectiveVisible,
		resetBoardNodeVisibility,
		setBoardNodeVisible,
		type BoardNode
	} from './board-visibility.svelte';

	interface Row {
		node: BoardNode;
		depth: number;
	}

	const rows = $derived.by(() => {
		void boardRegistry.version;
		const byParent: Record<string, BoardNode[]> = {};
		for (const node of Object.values(boardNodes)) {
			const key = node.parentId ?? '__root__';
			(byParent[key] ??= []).push(node);
		}
		for (const list of Object.values(byParent)) {
			list.sort((a, b) => {
				if (a.kind === 'section' && b.kind === 'section') {
					return boardSectionRank(a.id) - boardSectionRank(b.id);
				}
				if (a.kind === 'section') return -1;
				if (b.kind === 'section') return 1;
				return a.order - b.order || a.label.localeCompare(b.label, 'ru');
			});
		}
		const flat: Row[] = [];
		const seen: Record<string, true> = {};
		const visit = (parentId: string | null, depth: number) => {
			for (const node of byParent[parentId ?? '__root__'] ?? []) {
				if (seen[node.id]) continue;
				seen[node.id] = true;
				flat.push({ node, depth });
				visit(node.id, depth + 1);
			}
		};
		visit(null, 0);
		return flat;
	});

	const hidden = $derived(countHiddenBoardNodes());
	const ownVisible = (node: BoardNode): boolean => boardVisibility[node.id] !== false;
	const inheritedOff = (node: BoardNode): boolean =>
		ownVisible(node) && !isBoardNodeEffectiveVisible(node.id);

	function toggle(node: BoardNode) {
		setBoardNodeVisible(node.id, !ownVisible(node));
	}
</script>

<div class="ub-vis-panel">
	<div class="ub-vis-head">
		<p class="ub-vis-summary" aria-live="polite">
			{hidden === 0 ? 'Все узлы видимы' : `Скрыто узлов: ${hidden}`}
		</p>
		<button
			type="button"
			class="ub-vis-reset"
			disabled={hidden === 0}
			onclick={() => resetBoardNodeVisibility()}>Показать всё</button
		>
	</div>
	<p class="ub-vis-note">
		Выключение раздела скрывает его образцы; включение возвращает их с учётом собственных
		переключателей.
	</p>
	<div class="ub-vis-scroll">
		{#if rows.length === 0}
			<p class="ub-panel-empty">Узлы появятся после загрузки разделов.</p>
		{:else}
			{#each rows as { node, depth } (node.id)}
				{@const own = ownVisible(node)}
				{@const inherited = inheritedOff(node)}
				<div
					class="ub-vis-row"
					class:ub-vis-row--section={node.kind === 'section'}
					class:ub-vis-row--off={!own}
					class:ub-vis-row--inherited={inherited}
					style={`padding-left: ${8 + depth * 14}px;`}
					data-ub-vis-node={node.id}
				>
					<span class="ub-vis-label" title={node.label}>{node.label}</span>
					{#if inherited}<span class="ub-vis-badge">родитель скрыт</span>{/if}
					<button
						type="button"
						class="ub-vis-toggle"
						aria-pressed={own}
						aria-label={`${own ? 'Скрыть' : 'Показать'} ${node.label}`}
						title={own ? 'Скрыть узел' : 'Показать узел'}
						onclick={() => toggle(node)}
					>
						{#if own}<Eye size={13} aria-hidden="true" />{:else}<EyeOff
								size={13}
								aria-hidden="true"
							/>{/if}
					</button>
				</div>
			{/each}
		{/if}
	</div>
</div>

<style>
	.ub-vis-panel {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-height: 0;
		flex: 1;
	}
	.ub-vis-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.ub-vis-summary {
		margin: 0;
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ub-vis-reset {
		border: 1px solid var(--border);
		border-radius: 7px;
		background: transparent;
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		padding: 5px 7px;
		cursor: pointer;
	}
	.ub-vis-reset:hover:not(:disabled) {
		background: var(--accent);
	}
	.ub-vis-reset:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.ub-vis-note {
		margin: 0;
		font: 500 9px/1.45 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ub-vis-scroll {
		min-height: 0;
		flex: 1;
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: color-mix(in oklab, var(--background) 70%, transparent);
		padding: 4px 0;
	}
	.ub-vis-row {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 26px;
		padding-right: 6px;
		font: 500 10px/1.25 var(--ub-mono);
		color: var(--foreground);
	}
	.ub-vis-row:hover {
		background: var(--accent);
	}
	.ub-vis-row--section {
		font-weight: 700;
		color: var(--foreground);
	}
	.ub-vis-row--off .ub-vis-label {
		opacity: 0.5;
		text-decoration: line-through;
	}
	.ub-vis-row--inherited .ub-vis-label {
		opacity: 0.55;
	}
	.ub-vis-label {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ub-vis-badge {
		flex: none;
		font: 600 8px/1 var(--ub-mono);
		color: var(--muted-foreground);
		border: 1px dashed var(--border);
		border-radius: 4px;
		padding: 2px 3px;
	}
	.ub-vis-toggle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 22px;
		flex: none;
		border: 0;
		border-radius: 5px;
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.ub-vis-toggle:hover {
		background: color-mix(in oklab, var(--foreground) 10%, transparent);
		color: var(--foreground);
	}
	.ub-vis-toggle[aria-pressed='true'] {
		color: var(--color-success-600, #059669);
	}
	.ub-panel-empty {
		margin: 0;
		padding: 14px 10px;
		font-size: 11px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
</style>
