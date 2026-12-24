<script lang="ts">
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { strings } from '$lib/shared/constants';
	import { Music, ZoomIn } from '@lucide/svelte';

	interface Props {
		volume: OfflineVolume | undefined;
		isLoading: boolean;
		isPlaying: boolean;
		onZoom: () => void;
	}

	let { volume, isLoading, isPlaying, onZoom }: Props = $props();

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onZoom();
		}
	}
</script>

<div class="group relative shrink-0">
	<!-- Animated iridescent aura while playing -->
	{#if isPlaying}
		<div
			class="volume-cover-aura absolute -inset-1.5 scale-105 animate-pulse rounded-2xl opacity-90 blur-md transition-transform duration-500"
		></div>
	{/if}

	{#if isLoading}
		<Skeleton class="aspect-2/3 w-36 rounded-2xl shadow-md sm:w-48" />
	{:else if volume?.coverUrl}
		<div
			role="button"
			tabindex="0"
			onclick={onZoom}
			onkeydown={handleKeydown}
			class="relative cursor-pointer overflow-hidden rounded-2xl shadow-lg transition-transform duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary {isPlaying
				? 'scale-105 shadow-xl'
				: 'group-hover:scale-102'}"
			title={strings.volume.zoomCoverTitle}
		>
			<BlurhashImage
				src={volume.coverUrl}
				blurhash={volume.blurhash}
				alt={volume.title}
				width={320}
				height={480}
				loading="eager"
				fetchpriority="high"
				class="aspect-2/3 w-36 sm:w-48"
			/>
			<!-- Hover overlay with zoom icon -->
			<div
				class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
			>
				<div
					class="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md"
				>
					<ZoomIn class="h-3.5 w-3.5" />
					<span>{strings.broadcasts.zoomInLabel}</span>
				</div>
			</div>

			<!-- Playing volume indicator -->
			{#if isPlaying}
				<div
					class="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md"
				>
					<Music class="h-3 w-3 animate-bounce text-primary" />
					<span>{strings.volume.playingUpper}</span>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.volume-cover-aura {
		background: linear-gradient(
			135deg,
			rgb(var(--vol-accent)),
			#ec4899,
			#8b5cf6,
			rgb(var(--vol-accent))
		);
		background-size: 300% 300%;
		animation:
			gradient-flow 4s ease infinite,
			pulse 3s infinite;
	}

	@keyframes gradient-flow {
		0% {
			background-position: 0% 50%;
		}
		50% {
			background-position: 100% 50%;
		}
		100% {
			background-position: 0% 50%;
		}
	}
</style>
