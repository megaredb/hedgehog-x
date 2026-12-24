<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		file,
		note,
		children,
		class: className = ''
	}: { file: string; note?: string; children: Snippet; class?: string } = $props();
</script>

<div class="ub-specimen {className}">
	<div class="ub-specimen-label">
		<code>{file}</code>
		{#if note}<span class="ub-audit-tag">{note}</span>{/if}
	</div>
	<div class="ub-specimen-body">
		{@render children()}
	</div>
</div>
