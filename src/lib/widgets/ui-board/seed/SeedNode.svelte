<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Layers } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { SeedNode } from './seed-model';

	let { node, children }: { node: SeedNode; children: Snippet } = $props();
</script>

<article
	class="ub-seed-node"
	data-seed-node={node.id}
	data-seed-kind={node.kind}
	data-seed-layer={node.layer}
	data-seed-step={node.step}
	data-decompose-kind={node.decompose}
	style={`left: ${node.x}px; top: ${node.y}px; width: ${node.width}px;`}
	aria-label={`${node.title} — ${node.kind}, слой ${node.layer}`}
>
	<header class="ub-seed-node-head">
		<span class="ub-seed-kind">{node.kind}</span>
		<span class="ub-seed-layer">{node.layer}</span>
		<code class="ub-seed-id">{node.id}</code>
		<span class="ub-seed-coords" title="Координата и ширина в world-space">
			x {node.x} · y {node.y} · {node.width}px
		</span>
		<span
			class="ub-provenance mock"
			title="Самодостаточная мини-композиция для доски; не зависит от stores и route"
		>
			mock
		</span>
		<a
			class="ub-seed-decompose"
			href={resolve('/dev/ui-board/decompose/[kind]/[id]', {
				kind: node.decompose,
				id: node.id
			})}
			data-seed-decompose={node.id}
		>
			<Layers size={11} aria-hidden="true" />
			<span>Разложить</span>
		</a>
	</header>
	{#if node.caption}
		<p class="ub-seed-caption">{node.caption}</p>
	{/if}
	<div class="ub-seed-node-body">
		{@render children()}
	</div>
</article>

<style>
	.ub-seed-node {
		--ub-seed-node-layer: var(--ub-layer-app);
		position: absolute;
		z-index: 2;
		display: flex;
		flex-direction: column;
		gap: 7px;
		min-width: 0;
		color: var(--foreground);
	}
	.ub-seed-node[data-seed-layer='shared'] {
		--ub-seed-node-layer: var(--ub-layer-shared);
	}
	.ub-seed-node[data-seed-layer='entities'] {
		--ub-seed-node-layer: var(--ub-layer-entities);
	}
	.ub-seed-node[data-seed-layer='features'] {
		--ub-seed-node-layer: var(--ub-layer-features);
	}
	.ub-seed-node[data-seed-layer='widgets'] {
		--ub-seed-node-layer: var(--ub-layer-widgets);
	}
	.ub-seed-node[data-seed-layer='pages'] {
		--ub-seed-node-layer: var(--ub-layer-pages);
	}
	.ub-seed-node-head {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 5px 7px;
		width: fit-content;
		max-width: 100%;
		padding: 4px 7px;
		border: 1px solid var(--border);
		border-radius: 9px;
		background: color-mix(in oklab, var(--popover) 92%, transparent);
		font: 600 10px/1.35 var(--ub-mono);
		color: var(--muted-foreground);
		user-select: text;
	}
	.ub-seed-kind {
		font: 700 9px/1 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ub-seed-node-layer);
		border: 1px solid color-mix(in oklab, var(--ub-seed-node-layer) 55%, transparent);
		border-radius: 4px;
		padding: 2px 4px;
	}
	.ub-seed-layer {
		color: var(--ub-seed-node-layer);
		font-weight: 700;
	}
	.ub-seed-id {
		font: 700 10px/1.35 var(--ub-mono);
		color: var(--foreground);
	}
	.ub-seed-coords {
		font: 500 9px/1.35 var(--ub-mono);
		white-space: nowrap;
	}
	.ub-seed-node-head .ub-provenance {
		font-size: 7px;
	}
	.ub-seed-decompose {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 20px;
		padding: 0 6px;
		border: 1px dashed color-mix(in oklab, var(--foreground) 38%, transparent);
		border-radius: 5px;
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
	}
	.ub-seed-decompose:hover {
		background: var(--accent);
	}
	.ub-seed-decompose:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ub-seed-caption {
		margin: 0;
		font: 500 11px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
		max-width: 100%;
	}
	.ub-seed-node-body {
		position: relative;
		min-width: 0;
		border: 1px solid color-mix(in oklab, var(--ub-seed-node-layer) 26%, var(--border));
		border-radius: 16px;
		background: var(--card);
		color: var(--card-foreground);
		padding: 14px;
		box-shadow: 0 22px 55px rgb(0 0 0 / 16%);
		overflow: hidden;
	}
	.ub-seed-node[data-seed-kind='layout'] .ub-seed-node-body,
	.ub-seed-node[data-seed-kind='page'] .ub-seed-node-body {
		background: color-mix(in oklab, var(--card) 82%, var(--background));
	}
	/* FSD boundaries on seed nodes: an inset 1.5px ring on a non-layout pseudo frame. */
	:global(.ub-root.ub-fsd-bounds) .ub-seed-node::before {
		content: '';
		position: absolute;
		inset: -13px;
		z-index: -1;
		border-radius: 21px;
		background: color-mix(in oklab, var(--ub-seed-node-layer) 5%, transparent);
		box-shadow: inset 0 0 0 1.5px var(--ub-seed-node-layer);
		pointer-events: none;
	}
</style>
