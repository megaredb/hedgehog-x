<script lang="ts">
	import { ChevronDown, ChevronUp } from '@lucide/svelte';
	import { fade } from 'svelte/transition';
	import type { ShowcaseBook } from '$lib/shared/types';
	import { strings } from '$lib/shared/constants';
	import { adjacentShowcaseIndex } from './showcase-view';

	let {
		books,
		currentIndex,
		onNavigate
	}: {
		books: ShowcaseBook[];
		currentIndex: number;
		onNavigate: (index: number) => void;
	} = $props();

	const controls = $derived([
		{
			id: 'prev',
			visible: currentIndex > 0,
			label: strings.home.prevBookAria,
			icon: ChevronUp,
			position: 'top-4 md:top-16',
			target: adjacentShowcaseIndex(currentIndex, -1, books.length)
		},
		{
			id: 'next',
			visible: currentIndex < books.length - 1,
			label: strings.home.nextBookAria,
			icon: ChevronDown,
			position: 'bottom-5 md:bottom-8',
			target: adjacentShowcaseIndex(currentIndex, 1, books.length)
		}
	]);
</script>

{#each controls as control (control.id)}
	{#if control.visible}
		{@const Icon = control.icon}
		<button
			type="button"
			transition:fade={{ duration: 300 }}
			onclick={() => onNavigate(control.target)}
			class="showcase-scroll-indicator pointer-events-auto absolute left-1/2 z-20 flex -translate-x-1/2 animate-bounce cursor-pointer flex-col items-center gap-1 text-foreground/60 transition-colors duration-300 select-none hover:text-foreground {control.position}"
			title={control.label}
			aria-label={control.label}
		>
			<Icon class="h-8 w-8" />
		</button>
	{/if}
{/each}

<style>
	@media (orientation: landscape) and (max-height: 500px) and (max-width: 1100px) {
		.showcase-scroll-indicator {
			display: none;
		}
	}
</style>
