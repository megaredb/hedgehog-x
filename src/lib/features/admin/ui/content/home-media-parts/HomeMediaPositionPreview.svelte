<script lang="ts">
	import type { HomeMediaKind, HomeMediaOrientation, HomeMediaPoint } from './home-media-position';
	import { formatHomeMediaPosition } from './home-media-position';

	interface Props {
		media: HomeMediaKind;
		url: string | null;
		orientation: HomeMediaOrientation;
		position: HomeMediaPoint;
		ariaLabel: string;
		emptyLabel: string;
		onPointerDown: (event: PointerEvent) => void;
	}

	let { media, url, orientation, position, ariaLabel, emptyLabel, onPointerDown }: Props = $props();
</script>

<div
	role="group"
	aria-label={ariaLabel}
	class="relative mx-auto w-full touch-none overflow-hidden rounded-lg border border-border/60 bg-muted {orientation ===
	'portrait'
		? 'aspect-[9/16] max-w-[150px]'
		: 'aspect-video'}"
	onpointerdown={onPointerDown}
>
	{#if url}
		{#if media === 'image'}
			<img
				src={url}
				alt=""
				class="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
				style="object-position: {formatHomeMediaPosition(position)}"
				draggable="false"
			/>
		{:else}
			<video
				src={url}
				class="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
				style="object-position: {formatHomeMediaPosition(position)}"
				autoplay
				muted
				loop
				playsinline
				preload="metadata"
			></video>
		{/if}
	{:else}
		<div
			class="flex h-full items-center justify-center px-2 text-center text-[10px] text-muted-foreground"
		>
			{emptyLabel}
		</div>
	{/if}
</div>
