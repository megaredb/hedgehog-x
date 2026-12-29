<script lang="ts">
	import { X } from '@lucide/svelte';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';

	interface Props {
		pendingIllustrations: BroadcastIllustration[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		onRemove: (id: string) => void;
	}

	let { pendingIllustrations, timingIllustrations, isRevealed, onRemove }: Props = $props();
</script>

{#if pendingIllustrations.length > 0}
	<div class="mb-2 flex gap-2 overflow-x-auto">
		{#each pendingIllustrations as image (image.key || image.id)}
			<div class="relative w-20 shrink-0">
				<img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="h-14 w-20 rounded-lg object-cover {timingIllustrations && !isRevealed(image)
						? 'blur-md'
						: ''}"
					loading="lazy"
				/>
				<button
					type="button"
					class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-background text-foreground shadow"
					onclick={() => onRemove(image.id)}
					aria-label={strings.broadcasts.removeIllustrationAria}><X class="h-2.5 w-2.5" /></button
				>
				<span class="mt-0.5 block text-[8px] leading-tight text-muted-foreground">
					{#if image.caption}<span class="block truncate">{image.caption}</span>{/if}
					{#if image.volumeTitle}<span class="block truncate">Том «{image.volumeTitle}»</span>{/if}
					{#if image.itemTitle}<span class="block truncate">{image.itemTitle}</span>{/if}
					{#if !image.isCover}
						<span class="block truncate tabular-nums">
							{formatDuration(image.programTimeSeconds)} · {formatDuration(image.showAtSeconds)} в главе
						</span>
					{/if}
				</span>
			</div>
		{/each}
	</div>
{/if}
