<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import type { BoardProvenance } from './board-visibility.svelte';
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
</script>

<div class="ub-specimen {className}">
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
	</div>
	<div class="ub-specimen-body">
		{@render children()}
	</div>
</div>
