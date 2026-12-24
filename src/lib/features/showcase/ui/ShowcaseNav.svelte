<script lang="ts">
	import { ChevronUp, ChevronDown, MonitorPlay, MonitorOff } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import type { ShowcaseBook } from '$lib/shared/types';
	import { strings } from '$lib/shared/constants';

	let {
		books,
		currentIndex,
		isVideoPlaying,
		onScrollTo,
		onToggleVideo
	}: {
		books: ShowcaseBook[];
		currentIndex: number;
		isVideoPlaying: boolean;
		onScrollTo: (index: number) => void;
		onToggleVideo: () => void;
	} = $props();

	const hasPrev = $derived(currentIndex > 0);
	const hasNext = $derived(currentIndex < books.length - 1);

	const arrowButtons = $derived([
		{
			id: 'prev',
			disabled: !hasPrev,
			title: hasPrev ? strings.showcase.prevTitle(books[currentIndex - 1].title) : '',
			srLabel: strings.showcase.upSr,
			icon: ChevronUp,
			onclick: () => onScrollTo(currentIndex - 1)
		},
		{
			id: 'next',
			disabled: !hasNext,
			title: hasNext ? strings.showcase.nextTitle(books[currentIndex + 1].title) : '',
			srLabel: strings.showcase.downSr,
			icon: ChevronDown,
			onclick: () => onScrollTo(currentIndex + 1)
		}
	]);
</script>

<div
	class="showcase-nav pointer-events-auto absolute top-[42%] right-3 z-10 flex -translate-y-1/2 flex-col items-center gap-3 md:top-1/2 md:right-8 md:gap-4"
>
	<!-- Navigation controls -->
	<div
		class="flex flex-col overflow-hidden rounded-full border border-border/40 bg-background/50 shadow-xl backdrop-blur-md"
	>
		{#each arrowButtons as arrow (arrow.id)}
			{@const Icon = arrow.icon}
			{#if arrow.id === 'next'}
				<div class="h-px w-full bg-border/40"></div>
			{/if}
			<Button
				variant="ghost"
				size="icon"
				class="h-12 w-12 rounded-none text-foreground transition-all duration-300 hover:bg-foreground/10 disabled:opacity-30"
				disabled={arrow.disabled}
				onclick={arrow.onclick}
				title={arrow.title}
			>
				<Icon class="h-7 w-7" />
				<span class="sr-only">{arrow.srLabel}</span>
			</Button>
		{/each}
	</div>

	<!-- Video playback control -->
	<Button
		variant="outline"
		size="icon"
		class="mt-2 h-12 w-12 rounded-full border border-border/40 bg-background/50 text-foreground shadow-xl backdrop-blur-md transition-all duration-300 hover:bg-foreground/10"
		onclick={onToggleVideo}
		title={isVideoPlaying ? strings.showcase.disableVideoBg : strings.showcase.enableVideoBg}
	>
		{#if isVideoPlaying}
			<MonitorOff class="h-5 w-5" />
		{:else}
			<MonitorPlay class="h-5 w-5" />
		{/if}
		<span class="sr-only">{strings.showcase.toggleVideoSr}</span>
	</Button>
</div>

<style>
	@media (orientation: landscape) and (max-height: 500px) and (max-width: 1100px) {
		:global(.showcase-nav) {
			right: 0.5rem;
			gap: 0.5rem;
		}

		:global(.showcase-nav button) {
			width: 2.5rem;
			height: 2.5rem;
		}

		:global(.showcase-nav button svg) {
			width: 1.25rem;
			height: 1.25rem;
		}
	}
</style>
