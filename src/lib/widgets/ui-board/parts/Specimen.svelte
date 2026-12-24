<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { Eye, EyeOff } from '@lucide/svelte';
	import {
		type BoardProvenance,
		isBoardNodeEffectiveVisible,
		registerBoardNode,
		toggleBoardNodeEffective
	} from './board-visibility.svelte';
	import {
		breakdownFilePath,
		ensureBreakdownSources,
		extractBreakdownSource,
		hasBreakdownSource
	} from './breakdown-links.svelte';
	let {
		file,
		note,
		provenance,
		breakdownFile,
		children,
		class: className = ''
	}: {
		file: string;
		note?: string;
		provenance?: BoardProvenance;
		/** Explicit source path when the visible label is not a src/... path itself. */
		breakdownFile?: string;
		children: Snippet;
		class?: string;
	} = $props();

	onMount(() => {
		ensureBreakdownSources();
	});

	const breakdownTarget = $derived.by(() => {
		const candidate = breakdownFile ?? extractBreakdownSource(file);
		return candidate && hasBreakdownSource(candidate) ? candidate : null;
	});

	const provenanceTitle: Record<BoardProvenance, string> = {
		real: 'Точный production-компонент as-is либо реальные данные/токены источника',
		forced: 'Настоящий компонент, но CSS-состояние форсировано общим оверлеем',
		mock: 'Board-локальная композиция/helper или придуманное состояние'
	};

	let root = $state<HTMLDivElement | null>(null);
	let nodeId = $state('');
	const nodeVisible = $derived(nodeId ? isBoardNodeEffectiveVisible(nodeId) : true);

	// Register each specimen as a child visibility node of its section. The id is
	// derived from the section + source label + occurrence, so it survives lazy
	// section unmount/remount and keeps its switch state.
	$effect(() => {
		const el = root;
		if (!el) return;
		const section = el.closest<HTMLElement>('section.ub-section');
		const sectionId = section?.id ?? 'board';
		const scope: ParentNode = section ?? el.closest('.ub-plane') ?? document;
		const specimens = Array.from(scope.querySelectorAll<HTMLElement>('.ub-specimen'));
		const sameSource = specimens.filter((item) => item === el || item.dataset.ubFile === file);
		const occurrence = Math.max(0, sameSource.indexOf(el));
		const id = `specimen:${sectionId}:${occurrence}:${file}`;
		nodeId = id;
		return registerBoardNode({
			id,
			parentId: section ? sectionId : null,
			label: file,
			kind: 'specimen',
			order: Math.max(0, specimens.indexOf(el))
		});
	});
</script>

<div
	bind:this={root}
	class="ub-specimen {className}"
	data-ub-node-id={nodeId || undefined}
	data-ub-file={file}
	data-ub-node-hidden={!nodeVisible ? 'true' : undefined}
>
	<div class="ub-specimen-label">
		<span class="ub-specimen-file">
			<code>{file}</code>
			{#if breakdownTarget}
				<a
					class="ub-breakdown-link ub-specimen-file-link"
					href={resolve(breakdownFilePath(breakdownTarget) as '/')}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={`Разложить: ${file}`}
					title="Разложить: токены, shared/ui, иконки и inventory"
				></a>
			{/if}
		</span>
		{#if breakdownTarget}
			<a
				class="ub-breakdown-link ub-breakdown-cta"
				href={resolve(breakdownFilePath(breakdownTarget) as '/')}
				target="_blank"
				rel="noopener noreferrer"
				title="Токены, shared/ui, иконки и inventory этого элемента">разложить ↗</a
			>
		{/if}
		{#if provenance}<span class="ub-provenance {provenance}" title={provenanceTitle[provenance]}
				>{provenance}</span
			>{/if}
		{#if note}<span class="ub-audit-tag">{note}</span>{/if}
		{#if nodeId}
			<button
				type="button"
				class="ub-node-eye"
				data-ub-no-pan
				onclick={() => toggleBoardNodeEffective(nodeId)}
				aria-pressed={!nodeVisible}
				aria-label={nodeVisible ? `Скрыть образец ${file}` : `Показать образец ${file}`}
				title={nodeVisible ? 'Скрыть образец (геометрия сохраняется)' : 'Показать образец'}
			>
				{#if nodeVisible}<Eye size={12} aria-hidden="true" />{:else}<EyeOff
						size={12}
						aria-hidden="true"
					/>{/if}
			</button>
		{/if}
	</div>
	<div class="ub-specimen-body" class:ub-vis-off={!nodeVisible}>
		{@render children()}
	</div>
</div>

<style>
	.ub-node-eye {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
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
</style>
