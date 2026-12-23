<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import type { Snippet } from 'svelte';
	import * as Card from '$lib/components/ui/card';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { BookOpen } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	/** Layout only: /bookmarks is row-oriented, /history stacks a progress block below. */
	interface Props {
		variant?: 'bookmarks' | 'history';
		href: string;
		title: string;
		coverSrc?: string | null;
		blurhash?: string | null;
		coverAlt: string;
		eager?: boolean;
		badges: Snippet;
		subtitle: Snippet;
		actions: Snippet;
		children?: Snippet;
	}

	let {
		variant = 'bookmarks',
		href,
		title,
		coverSrc,
		blurhash,
		coverAlt,
		eager = false,
		badges,
		subtitle,
		actions,
		children
	}: Props = $props();
</script>

{#snippet cover()}
	{#if coverSrc}
		<a {href} aria-label={strings.bookmarks.goToChapterAria} class="shrink-0">
			<BlurhashImage
				src={coverSrc}
				{blurhash}
				alt={coverAlt}
				width={56}
				height={96}
				loading={eager ? 'eager' : 'lazy'}
				class="aspect-7/10 w-14 rounded-lg shadow-sm sm:w-16"
			/>
		</a>
	{:else}
		<div
			class="flex aspect-7/10 w-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:w-16"
		>
			<BookOpen class="h-6 w-6" />
		</div>
	{/if}
{/snippet}

{#snippet titleBlock()}
	<h3 class="truncate text-base font-semibold text-foreground">
		<a {href} class="hover:underline">{title}</a>
	</h3>
	{@render subtitle()}
{/snippet}

{#if variant === 'history'}
	<Card.Root
		class="group overflow-hidden border-border/60 bg-card/60 transition-all duration-200 hover:border-border hover:shadow-md"
	>
		<div class="flex items-start gap-3.5 p-4 sm:gap-4">
			{@render cover()}
			<div class="flex min-w-0 flex-1 flex-col gap-2.5">
				<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<div class="min-w-0 flex-1 space-y-1">
						<div class="flex flex-wrap items-center gap-2">
							{@render badges()}
						</div>
						<div>
							{@render titleBlock()}
						</div>
					</div>
					<div class="shrink-0 pt-1 sm:pt-0">{@render actions()}</div>
				</div>
				{@render children?.()}
			</div>
		</div>
	</Card.Root>
{:else}
	<Card.Root
		class="group overflow-hidden border-border/60 bg-card/60 transition-all duration-200 hover:border-border hover:shadow-md"
	>
		<div class="flex flex-col gap-3.5 p-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
				{@render cover()}
				<div class="min-w-0 flex-1 space-y-1">
					<div class="flex flex-wrap items-center gap-2">
						{@render badges()}
					</div>
					{@render titleBlock()}
					{@render children?.()}
				</div>
			</div>
			<div class="flex items-center justify-end gap-2 pt-2 sm:pt-0">
				{@render actions()}
			</div>
		</div>
	</Card.Root>
{/if}
