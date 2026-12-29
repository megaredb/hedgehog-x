<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Track } from '$lib/entities/audio';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import MarqueeText from '$lib/shared/ui/MarqueeText.svelte';
	import { strings } from '$lib/shared/constants';
	import GlobalPlayerSourceBadge from './GlobalPlayerSourceBadge.svelte';
	import type { GlobalPlayerPlaybackSource } from './global-player-model';

	interface Props {
		variant: 'desktop' | 'mini';
		track: Track | null;
		volumeHref: string | undefined;
		playbackSource: GlobalPlayerPlaybackSource;
		showSourceBadge: boolean;
	}

	let { variant, track, volumeHref, playbackSource, showSourceBadge }: Props = $props();

	const artworkSrc = $derived(track?.artwork ?? track?.images?.[0] ?? '/logo.webp');
	const artworkAlt = $derived(track?.title ?? strings.player.chapterFallback);
	const album = $derived(track?.album ?? strings.player.volumeFallback);
</script>

{#snippet titleLine(className: string)}
	<p class="flex min-w-0 items-center gap-1.5 {className}">
		<MarqueeText class="min-w-0" text={track?.title ?? strings.player.chapterFallback} />
		<GlobalPlayerSourceBadge source={playbackSource} visible={showSourceBadge} />
	</p>
{/snippet}

{#if variant === 'desktop'}
	<div class="flex h-fit max-w-full min-w-0 items-center gap-2">
		{#if volumeHref}
			<a
				href={resolve(volumeHref as '/')}
				class="flex max-w-full min-w-0 items-center gap-2 transition-opacity hover:opacity-80"
			>
				<BlurhashImage
					class="h-10 w-10 shrink-0 rounded-sm border object-cover"
					src={artworkSrc}
					alt={artworkAlt}
					blurhash={track?.blurhash}
					loading="eager"
				/>
				<div class="flex min-w-0 flex-col">
					{@render titleLine('text-sm font-medium')}
					<p class="truncate text-xs text-muted-foreground">
						{album}
					</p>
				</div>
			</a>
		{:else}
			<BlurhashImage
				class="h-10 w-10 shrink-0 rounded-sm border object-cover"
				src={artworkSrc}
				alt={artworkAlt}
				blurhash={track?.blurhash}
				loading="eager"
			/>
			<div class="flex min-w-0 flex-col">
				{@render titleLine('text-sm font-medium')}
				<p class="truncate text-xs text-muted-foreground">
					{album}
				</p>
			</div>
		{/if}
	</div>
{:else}
	<BlurhashImage
		class="h-12 w-12 shrink-0 rounded-md border border-border/40 object-cover shadow-sm"
		src={artworkSrc}
		alt={artworkAlt}
		blurhash={track?.blurhash}
		loading="eager"
	/>
	<div class="flex min-w-0 flex-1 flex-col text-left">
		{@render titleLine('text-base leading-tight font-medium')}
		<p class="truncate text-sm leading-tight text-muted-foreground">
			{album}
		</p>
	</div>
{/if}
