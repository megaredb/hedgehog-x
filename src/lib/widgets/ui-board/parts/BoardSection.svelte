<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		id,
		index,
		title,
		subtitle,
		children
	}: { id: string; index: string; title: string; subtitle: string; children: Snippet } = $props();
</script>

<section {id} class="ub-section" data-ub-level={id}>
	<header class="ub-section-head">
		<span class="ub-section-index">LEVEL {index}</span>
		<h2 class="ub-section-title">{title}</h2>
		<p class="ub-section-subtitle">{subtitle}</p>
	</header>
	<div class="ub-section-body">
		{@render children()}
	</div>
</section>
