<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import type { ShareVolumeLike } from './shareModal';

	let { volume, bookTitle }: { volume: ShareVolumeLike; bookTitle?: string | null } = $props();
</script>

<div class="flex items-center gap-3 rounded-2xl border border-border/50 bg-muted/30 p-3">
	{#if volume.coverUrl}
		<BlurhashImage
			src={volume.coverUrl}
			blurhash={volume.blurhash}
			alt={volume.title}
			class="h-14 w-10 shrink-0 rounded-lg shadow-xs"
		/>
	{/if}
	<div class="min-w-0 flex-1">
		<p class="truncate text-xs font-medium text-muted-foreground">
			{bookTitle || strings.common.appName}
		</p>
		<h3 class="truncate text-sm font-bold text-foreground">
			{volume.title}
		</h3>
		<span class="text-[11px] text-muted-foreground">{formatVolumeLabel(volume)}</span>
	</div>
</div>
