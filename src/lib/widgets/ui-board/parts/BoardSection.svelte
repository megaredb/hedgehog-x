<script lang="ts">
	import type { Snippet } from 'svelte';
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
</script>

<section
	{id}
	class="ub-section"
	data-ub-level={id}
	data-breakdown={breakdownAllowed ? 'true' : 'false'}
>
	<header class="ub-section-head">
		<span class="ub-section-index">LEVEL {index}</span>
		<h2 class="ub-section-title">{title}</h2>
		<p class="ub-section-subtitle">{subtitle}</p>
	</header>
	<div class="ub-section-body">
		{@render children()}
	</div>
</section>
