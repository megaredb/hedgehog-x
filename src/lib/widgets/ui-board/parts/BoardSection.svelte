<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		activateBoardSection,
		boardSectionMinHeights,
		boardSectionState,
		deactivateBoardSection
	} from './board-lazy-state.svelte';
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
	let sectionEl = $state<HTMLElement | null>(null);
	let inView = $state(false);
	let deactivateTimer: ReturnType<typeof setTimeout> | undefined;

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
	style={active ? undefined : `min-height: ${boardSectionMinHeights[id] ?? 520}px`}
>
	<header class="ub-section-head">
		<span class="ub-section-index">LEVEL {index}</span>
		<h2 class="ub-section-title">{title}</h2>
		<p class="ub-section-subtitle">{subtitle}</p>
	</header>
	<div class="ub-section-body">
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
</style>
