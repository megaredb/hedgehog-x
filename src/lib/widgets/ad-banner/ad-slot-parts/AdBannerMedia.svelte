<script lang="ts">
	import type { CustomAdBanner } from '$lib/entities/ad';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';

	interface Props {
		banner: CustomAdBanner;
	}

	let { banner }: Props = $props();

	const mediaClass =
		'h-14 w-14 shrink-0 rounded-xl border border-border/50 object-cover shadow-xs sm:h-16 sm:w-16';
</script>

{#if banner.mediaType === 'video' && banner.videoUrl}
	<video
		src={resolveMediaUrl(banner.videoUrl)}
		class={mediaClass}
		autoplay
		muted
		loop
		playsinline
		preload="metadata"
		aria-label={banner.title}
	></video>
{:else if banner.imageUrl}
	<img
		src={resolveMediaUrl(banner.imageUrl)}
		alt={banner.title}
		loading="lazy"
		class={mediaClass}
	/>
{/if}
