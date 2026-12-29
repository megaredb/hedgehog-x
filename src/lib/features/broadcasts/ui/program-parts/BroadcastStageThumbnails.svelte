<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';

	interface Props {
		images: BroadcastIllustration[];
		timingIllustrations: boolean;
		selectedImageId: string | null;
		onSelectImage: (id: string) => void;
	}

	let { images, timingIllustrations, selectedImageId, onSelectImage }: Props = $props();
</script>

{#if !timingIllustrations && images.length > 0}
	<div class="absolute inset-x-4 bottom-2 z-20 max-lg:hidden">
		<div class="no-scrollbar flex gap-2 overflow-x-auto pb-1">
			{#each images as image (image.key || image.id)}
				<button
					type="button"
					class="shrink-0 overflow-hidden rounded-lg border-2 transition {selectedImageId ===
					(image.key || image.id)
						? 'border-primary'
						: 'border-white/20 hover:border-white/50'}"
					onclick={() => onSelectImage(image.key || image.id)}
					aria-label={image.caption ?? strings.broadcasts.illustrationFallback}
				>
					<img
						src={image.imageUrl}
						alt={image.caption ?? ''}
						class="h-16 w-24 object-cover sm:h-20 sm:w-32"
						loading="lazy"
					/>
				</button>
			{/each}
		</div>
	</div>
{/if}
