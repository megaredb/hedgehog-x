<script lang="ts">
	import { ChevronRight, Pause } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player/model/audio-store.svelte';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
</script>

{#if audioStore.replayGap}
	<div
		class="pointer-events-none sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-200 h-0 w-full"
	>
		<button
			type="button"
			class="pointer-events-auto absolute right-4 bottom-2 flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-border/80 bg-background/95 px-2.5 py-2 text-left shadow-xl backdrop-blur-md transition-colors hover:border-foreground/40 hover:bg-muted/70"
			onclick={() => audioStore.skipReplayGap()}
			aria-label={`${strings.broadcasts.replayPauseSkipBtn}. ${strings.broadcasts.replayPauseRemaining(formatDuration(Math.ceil(audioStore.replayGap.remainingSeconds)))}`}
		>
			<span
				class="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-foreground"
				aria-hidden="true"
			>
				<Pause class="size-3" fill="currentColor" />
			</span>
			<span class="flex min-w-0 flex-col">
				<span class="text-xs font-semibold">{strings.broadcasts.replayPauseSkipBtn}</span>
				<span class="text-[10px] text-muted-foreground tabular-nums">
					{strings.broadcasts.replayPauseRemaining(
						formatDuration(Math.ceil(audioStore.replayGap.remainingSeconds))
					)}
				</span>
			</span>
			<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
		</button>
	</div>
{/if}
