<script lang="ts">
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { Play } from '@lucide/svelte';

	interface Props {
		volume: OfflineVolume;
		onPlay: () => void;
	}

	let { volume, onPlay }: Props = $props();
</script>

<!-- Next volume promo card -->
<div
	class="flex flex-col items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 shadow-sm sm:flex-row"
>
	{#if volume.coverUrl}
		<BlurhashImage
			src={volume.coverUrl}
			blurhash={volume.blurhash}
			alt={volume.title}
			class="h-28 w-20 shrink-0 rounded-xl shadow-md"
		/>
	{/if}
	<div class="flex-1 text-center sm:text-left">
		<span class="text-xs font-bold tracking-wider text-primary uppercase">
			{strings.breadcrumbs.volumes}
			{formatVolumeLabel(volume)}
		</span>
		<h3 class="text-lg font-bold text-foreground">
			{volume.title}
		</h3>
		{#if volume.description}
			<p class="mt-1 line-clamp-2 text-xs text-muted-foreground">
				{volume.description}
			</p>
		{/if}
		<Button class="mt-3 w-full gap-2 sm:w-auto" onclick={onPlay}>
			<Play class="h-4 w-4 fill-current" />
			<span>{strings.volume.playNextVolume}</span>
		</Button>
	</div>
</div>
