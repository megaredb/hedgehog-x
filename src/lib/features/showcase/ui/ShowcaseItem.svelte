<script lang="ts">
	import type { ShowcaseBook } from '$lib/shared/types';
	import { inview } from '$lib/shared/lib/actions/inview';
	import { Button } from '$lib/shared/ui/button';
	import { Play } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';

	let {
		book,
		index,
		total,
		onVisible
	}: {
		book: ShowcaseBook;
		index: number;
		total: number;
		onVisible: (idx: number) => void;
	} = $props();

	function handleInView(isVisible: boolean) {
		if (isVisible) {
			onVisible(index);
		}
	}
</script>

<section
	use:inview={handleInView}
	class="showcase-section relative flex h-full w-full shrink-0 snap-start snap-always flex-col justify-end overflow-hidden px-6 pr-20 pb-24 md:px-16 md:pr-24 md:pb-28 lg:px-24"
>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/75 via-black/30 to-transparent"
	></div>
	<div class="showcase-content relative z-10 max-w-2xl space-y-5 md:space-y-6">
		<p
			class="text-xs font-semibold tracking-[0.2em] text-foreground/60 tabular-nums"
			aria-hidden="true"
		>
			{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
		</p>
		{#if index === 0}
			<h1 class="type-display text-foreground drop-shadow-md">
				{book.title}
			</h1>
		{:else}
			<h2 class="type-display text-foreground drop-shadow-md">
				{book.title}
			</h2>
		{/if}
		{#if book.description}
			<p
				class="line-clamp-3 max-w-xl text-base leading-relaxed text-pretty text-foreground/90 drop-shadow sm:text-lg md:line-clamp-4 md:text-xl"
			>
				{book.description}
			</p>
		{/if}

		<div class="showcase-actions flex flex-wrap items-center gap-4 pt-2 md:pt-4">
			<Button
				size="lg"
				href={resolve(`/books/${book.id}`)}
				class="rounded-full px-8 text-base font-semibold shadow-lg shadow-primary/20"
			>
				<Play class="mr-2 h-5 w-5" />
				{strings.showcase.listenBtn}
			</Button>
		</div>
	</div>
</section>

<style>
	@media (orientation: landscape) and (max-height: 500px) and (max-width: 1100px) {
		.showcase-section {
			justify-content: flex-end;
			padding: 0.75rem 4.5rem 0.75rem 1.25rem;
		}

		.showcase-section h1,
		.showcase-section h2 {
			font-size: 1.5rem;
			line-height: 1.08;
		}

		.showcase-section p {
			font-size: 0.8125rem;
			line-height: 1.3;
			line-clamp: 2;
			-webkit-line-clamp: 2;
		}

		.showcase-content {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
			max-width: min(34rem, calc(100vw - 6.5rem));
		}

		.showcase-content > :global(*) {
			margin-top: 0;
			margin-bottom: 0;
		}

		.showcase-actions {
			padding-top: 0.25rem;
		}

		.showcase-section :global(a[data-slot='button']),
		.showcase-section :global(button) {
			height: 2.375rem;
			padding-inline: 1.25rem;
			font-size: 0.875rem;
		}
	}
</style>
