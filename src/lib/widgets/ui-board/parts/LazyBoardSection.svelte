<script lang="ts">
	import type { Component } from 'svelte';
	import BoardSection from './BoardSection.svelte';
	import { boardSectionState, markBoardSectionLoaded } from './board-lazy-state.svelte';

	let {
		id,
		index,
		title,
		subtitle,
		load
	}: {
		id: string;
		index: string;
		title: string;
		subtitle: string;
		load: () => Promise<{ default: Component }>;
	} = $props();

	let Loaded = $state<Component | null>(null);
	let loadError = $state('');
	let loadingStarted = false;
	const active = $derived(Boolean(boardSectionState.active[id]));

	$effect(() => {
		if (!active || Loaded || loadingStarted) return;
		loadingStarted = true;
		void load()
			.then((module) => {
				Loaded = module.default;
				markBoardSectionLoaded(id);
			})
			.catch((cause: unknown) => {
				loadError = cause instanceof Error ? cause.message : String(cause);
			});
	});
</script>

{#if Loaded}
	<Loaded />
{:else}
	<BoardSection {id} {index} {title} {subtitle}>
		{#if loadError}
			<div class="ub-load-state ub-load-state--error" role="status">
				Не удалось загрузить раздел: {loadError}
			</div>
		{:else if active}
			<div class="ub-load-state" data-ub-loading aria-hidden="true">загрузка раздела…</div>
		{:else}
			<div class="ub-load-state" data-ub-loading aria-hidden="true"></div>
		{/if}
	</BoardSection>
{/if}

<style>
	.ub-load-state {
		padding: 18px 0;
		font: 500 10px/1.5 var(--ub-mono);
		color: var(--muted-foreground);
		opacity: 0.6;
	}
	.ub-load-state--error {
		color: var(--destructive);
		opacity: 1;
	}
</style>
