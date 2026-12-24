<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { BoardProvenance } from './board-visibility.svelte';
	let {
		file,
		note,
		provenance,
		children,
		class: className = ''
	}: {
		file: string;
		note?: string;
		provenance?: BoardProvenance;
		children: Snippet;
		class?: string;
	} = $props();

	const provenanceTitle: Record<BoardProvenance, string> = {
		real: 'Точный production-компонент as-is либо реальные данные/токены источника',
		forced: 'Настоящий компонент, но CSS-состояние форсировано общим оверлеем',
		mock: 'Board-локальная композиция/helper или придуманное состояние'
	};
</script>

<div class="ub-specimen {className}">
	<div class="ub-specimen-label">
		<code>{file}</code>
		{#if provenance}<span class="ub-provenance {provenance}" title={provenanceTitle[provenance]}
				>{provenance}</span
			>{/if}
		{#if note}<span class="ub-audit-tag">{note}</span>{/if}
	</div>
	<div class="ub-specimen-body">
		{@render children()}
	</div>
</div>
