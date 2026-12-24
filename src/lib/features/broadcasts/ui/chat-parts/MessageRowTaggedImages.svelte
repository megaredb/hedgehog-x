<script lang="ts">
	import { ZoomIn } from '@lucide/svelte';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { illustrationCaption } from './messageRowView';

	interface Props {
		taggedImages: BroadcastIllustration[];
		taggedSpoiler: boolean;
		hasIntro: boolean;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
	}

	let { taggedImages, taggedSpoiler, hasIntro, onOpenImage }: Props = $props();
</script>

{#if taggedImages.length}
	<div
		class="{hasIntro ? 'mt-1.5' : ''} {taggedImages.length === 1
			? 'flex'
			: 'grid max-w-[min(100%,300px)] grid-cols-2 gap-1.5'}"
	>
		{#each taggedImages as tagged (tagged.key || tagged.id)}
			<button
				type="button"
				disabled={taggedSpoiler}
				onclick={() => {
					if (!taggedSpoiler) {
						onOpenImage?.({
							src: tagged.imageUrl,
							alt: illustrationCaption(tagged),
							caption: illustrationCaption(tagged)
						});
					}
				}}
				aria-label={taggedSpoiler
					? strings.broadcasts.spoilerHiddenTitle
					: strings.broadcasts.zoomIllustrationTitle(
							tagged.caption ?? strings.broadcasts.illustrationFallback.toLowerCase()
						)}
				class={taggedImages.length === 1
					? 'group relative block max-w-full overflow-hidden rounded-xl border border-border/40 bg-background/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default'
					: 'group relative block max-w-full overflow-hidden rounded-lg border border-border/40 bg-background/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default'}
			>
				<img
					src={tagged.imageUrl}
					alt={tagged.caption ?? strings.broadcasts.illustrationFallback}
					class="{taggedImages.length === 1
						? 'block max-h-60 min-h-24 w-auto max-w-[min(100%,260px)] min-w-32 object-cover transition group-hover:scale-[1.02]'
						: 'block h-28 w-32 max-w-full object-cover transition group-hover:scale-105 sm:h-32 sm:w-36'} {taggedSpoiler
						? 'scale-110 blur-md select-none'
						: ''}"
					loading="lazy"
				/>
				{#if !taggedSpoiler}
					<span
						class="pointer-events-none absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white opacity-80 transition group-hover:opacity-100"
					>
						<ZoomIn class="h-3.5 w-3.5" />
					</span>
				{:else}
					<span
						class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 text-[10px] font-bold tracking-wider text-white uppercase"
					>
						{strings.broadcasts.spoilersLabel.slice(0, -1)}
					</span>
				{/if}
			</button>
		{/each}
	</div>
{/if}
{#if taggedImages.length > 0}
	<div class="mt-1 flex flex-col gap-0.5">
		{#each taggedImages as tagged (tagged.key || tagged.id)}
			<span class="block truncate text-[9px] text-muted-foreground">
				{#if !taggedSpoiler && tagged.caption}{tagged.caption} ·
				{/if}
				{tagged.volumeTitle ? `Том «${tagged.volumeTitle}» · ` : ''}
				{tagged.itemTitle} · {formatDuration(tagged.programTimeSeconds)} в эфире · {formatDuration(
					tagged.showAtSeconds
				)} в главе
			</span>
		{/each}
	</div>
{/if}
