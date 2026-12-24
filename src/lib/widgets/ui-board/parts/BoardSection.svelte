<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Eye, EyeOff } from '@lucide/svelte';
	import {
		activateBoardSection,
		boardSectionMinHeights,
		boardSectionState,
		deactivateBoardSection
	} from './board-lazy-state.svelte';
	import { boardLayerLabels, boardSectionLayer, boardSectionRank } from './board-layers';
	import {
		isBoardNodeEffectiveVisible,
		registerBoardNode,
		toggleBoardNodeEffective
	} from './board-visibility.svelte';
	let {
		id,
		index,
		title,
		subtitle,
		children
	}: { id: string; index: string; title: string; subtitle: string; children: Snippet } = $props();

	// Levels that are indexes of tokens/components/inventory themselves stay
	// non-drillable; every other level (including new sections) opens breakdowns.
	const BREAKDOWN_EXCLUDED = new Set([
		'level-tokens',
		'level-shared-ui',
		'level-inventory',
		'level-icons'
	]);
	const breakdownAllowed = $derived(!BREAKDOWN_EXCLUDED.has(id));
	// The top section renders immediately; the rest of the huge board is hydrated only
	// once it approaches the viewport (jumpTo/search also call activateBoardSection).
	const eager = $derived(id === 'level-tokens' || id === 'level-refactor');
	const active = $derived(eager || Boolean(boardSectionState.active[id]));
	const layer = $derived(boardSectionLayer(id));
	const layerLabel = $derived(boardLayerLabels[layer]);
	const nodeVisible = $derived(isBoardNodeEffectiveVisible(id));
	let sectionEl = $state<HTMLElement | null>(null);
	let inView = $state(false);
	let deactivateTimer: ReturnType<typeof setTimeout> | undefined;

	// Register the section as a visibility node (parent of its specimens).
	$effect(() =>
		registerBoardNode({
			id,
			parentId: null,
			label: title,
			kind: 'section',
			order: boardSectionRank(id)
		})
	);

	// Keep observing (not once): after a jump we unmount sections that are no
	// longer near the viewport, so old iframes/DOM do not keep the board slow.
	$effect(() => {
		const element = sectionEl;
		if (!element) return;
		if (typeof IntersectionObserver === 'undefined') {
			inView = true;
			return;
		}
		const root = element.closest('.ub-viewport');
		const observer = new IntersectionObserver(
			(entries) => {
				inView = entries[entries.length - 1]?.isIntersecting ?? false;
			},
			{ root, rootMargin: '0px 0px 300px 0px' }
		);
		observer.observe(element);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (inView) activateBoardSection(id);
	});

	$effect(() => {
		if (eager || inView || boardSectionState.searching || !active) return;
		deactivateTimer = setTimeout(() => {
			if (!inView && !boardSectionState.searching) deactivateBoardSection(id);
		}, 1400);
		return () => {
			if (deactivateTimer) clearTimeout(deactivateTimer);
			deactivateTimer = undefined;
		};
	});
</script>

<section
	bind:this={sectionEl}
	{id}
	class="ub-section"
	data-ub-level={id}
	data-breakdown={breakdownAllowed ? 'true' : 'false'}
	data-deferred={active ? 'false' : 'true'}
	data-ub-node-id={id}
	data-ub-layer={layer}
	data-ub-node-hidden={nodeVisible ? undefined : 'true'}
	style={active ? undefined : `min-height: ${boardSectionMinHeights[id] ?? 520}px`}
>
	<header class="ub-section-head">
		<span class="ub-section-index">LEVEL {index}</span>
		<h2 class="ub-section-title">{title}</h2>
		<p class="ub-section-subtitle">{subtitle}</p>
		<span class="ub-section-tools">
			<span class="ub-layer-tag" title={`FSD-слой: ${layerLabel}`}>{layerLabel}</span>
			<button
				type="button"
				class="ub-node-eye"
				data-ub-no-pan
				onclick={() => toggleBoardNodeEffective(id)}
				aria-pressed={!nodeVisible}
				aria-label={nodeVisible ? `Скрыть раздел ${title}` : `Показать раздел ${title}`}
				title={nodeVisible ? 'Скрыть раздел (геометрия сохраняется)' : 'Показать раздел'}
			>
				{#if nodeVisible}<Eye size={13} aria-hidden="true" />{:else}<EyeOff
						size={13}
						aria-hidden="true"
					/>{/if}
			</button>
		</span>
	</header>
	<div class="ub-section-body" class:ub-vis-off={!nodeVisible} data-ub-node-body={id}>
		{#if active}
			{@render children()}
		{:else}
			<div class="ub-section-deferred" aria-hidden="true">
				<span>раздел загрузится при приближении</span>
			</div>
		{/if}
	</div>
</section>

<style>
	.ub-section-deferred {
		display: flex;
		align-items: flex-start;
		min-height: 120px;
	}
	.ub-section-deferred span {
		padding: 18px 0;
		font: 500 10px/1.5 var(--ub-mono);
		color: var(--muted-foreground);
		opacity: 0.55;
	}
	.ub-section-tools {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		align-self: center;
	}
	.ub-node-eye {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border: 1px solid transparent;
		border-radius: 6px;
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.ub-node-eye:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ub-node-eye:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ub-layer-tag {
		display: none;
		align-items: center;
		font: 700 9px/1 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ub-layer-color, var(--ub-layer-app));
		border: 1px solid currentColor;
		border-radius: 4px;
		padding: 3px 5px;
	}
</style>
