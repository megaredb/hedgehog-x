<script lang="ts">
	import { Image as ImageIcon, Trash2, Upload, Video } from '@lucide/svelte';
	import type { AdMediaType, CustomAdBanner } from '$lib/entities/ad';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { adminStrings } from '$lib/shared/constants';
	import { adBannerMediaLabels } from '../ads-helpers';

	interface Props {
		banner: CustomAdBanner;
		onPickMedia: (type: 'image' | 'video') => void;
	}

	let { banner, onPickMedia }: Props = $props();

	function clearMedia(event: MouseEvent) {
		banner.imageUrl = '';
		banner.videoUrl = '';
		notifyAutosave(event.currentTarget);
	}
</script>

{#if banner.mediaType === 'video' && banner.videoUrl}
	<div
		class="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted"
	>
		<video
			src={resolveMediaUrl(banner.videoUrl)}
			class="h-full w-full object-cover"
			autoplay
			muted
			loop
			playsinline
			preload="metadata"
		></video>
		{@render mediaActions('video')}
	</div>
{:else if banner.imageUrl}
	<div
		class="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted"
	>
		<img
			src={resolveMediaUrl(banner.imageUrl)}
			alt={banner.title}
			class="h-full w-full object-cover"
		/>
		{@render mediaActions('image')}
	</div>
{:else}
	<div class="flex w-20 shrink-0 flex-col gap-2">
		<button
			type="button"
			class="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border text-[10px] text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
			onclick={() => onPickMedia('image')}
		>
			<ImageIcon class="h-4 w-4" />
			{adminStrings.adBannerPickImageGif}
		</button>
		<button
			type="button"
			class="flex h-9 w-20 items-center justify-center gap-1 rounded-lg border border-dashed border-border text-[10px] text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
			onclick={() => onPickMedia('video')}
		>
			<Video class="h-3.5 w-3.5" />
			{adminStrings.adBannerPickVideo}
		</button>
	</div>
{/if}

{#snippet mediaActions(mediaType: AdMediaType)}
	{@const labels = adBannerMediaLabels(mediaType)}
	<div
		class="absolute inset-0 hidden items-center justify-center gap-1 bg-black/60 group-hover:flex"
	>
		<button
			type="button"
			class="rounded-lg bg-background/90 p-1.5 text-foreground"
			title={labels.replace}
			aria-label={labels.replace}
			onclick={() => onPickMedia(mediaType)}
		>
			<Upload class="h-3.5 w-3.5" />
		</button>
		<button
			type="button"
			class="rounded-lg bg-background/90 p-1.5 text-foreground"
			title={labels.remove}
			aria-label={labels.remove}
			onclick={clearMedia}
		>
			<Trash2 class="h-3.5 w-3.5" />
		</button>
	</div>
{/snippet}
