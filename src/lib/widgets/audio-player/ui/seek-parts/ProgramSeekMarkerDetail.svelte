<script lang="ts">
	import { cn } from '$lib/shared/lib/utils';
	import { formatDuration } from '$lib/shared/lib/utils';
	import {
		broadcastProgressMarkerKindLabel,
		isBroadcastProgressMarkerRevealed,
		type BroadcastProgressMarker
	} from '$lib/entities/broadcast';
	import { seekMarkerDotClass } from './seek-markers';

	interface Props {
		marker: BroadcastProgressMarker;
		safeProgramTime: number;
		spoilersHidden: boolean;
	}

	let { marker, safeProgramTime, spoilersHidden }: Props = $props();

	const revealed = $derived(
		isBroadcastProgressMarkerRevealed(marker, safeProgramTime, spoilersHidden)
	);
</script>

<div class="flex items-start gap-1.5">
	<span class={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', seekMarkerDotClass(marker.kind))}
	></span>
	<div class="min-w-0">
		<p class="text-[10px] leading-tight font-semibold">
			{broadcastProgressMarkerKindLabel(
				marker.kind
			)}{#if marker.endProgramTimeSeconds}{` · ${formatDuration(
					marker.programTimeSeconds
				)}–${formatDuration(marker.endProgramTimeSeconds)}`}{/if}
		</p>
		{#if revealed}
			{#if marker.label}
				<p class="mt-0.5 text-[11px] leading-snug break-words">
					{marker.label}
				</p>
			{/if}
			{#if marker.caption && marker.caption !== marker.label}
				<p class="mt-0.5 text-[10px] leading-snug break-words text-muted-foreground">
					{marker.caption}
				</p>
			{/if}
		{:else}
			<p class="mt-0.5 text-[10px] leading-snug text-muted-foreground">
				Спойлер — откроется при достижении таймкода
			</p>
		{/if}
		<p class="mt-0.5 text-[10px] leading-snug break-words text-muted-foreground">
			{marker.volumeTitle ? `Том «${marker.volumeTitle}» · ` : ''}{marker.itemTitle}
		</p>
	</div>
</div>
