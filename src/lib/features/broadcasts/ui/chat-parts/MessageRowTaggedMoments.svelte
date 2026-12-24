<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
	import { formatDuration } from '$lib/shared/lib/utils';

	interface Props {
		taggedMoments: BroadcastProgramMoment[];
	}

	let { taggedMoments }: Props = $props();
</script>

{#if taggedMoments.length}
	<div class="mt-1.5 flex flex-col gap-1.5">
		{#each taggedMoments as moment (moment.key)}
			<div class="w-fit max-w-full rounded-xl border border-border/50 bg-background/60 px-2.5 py-2">
				<div class="flex items-start gap-1.5">
					<Clock class="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
					<div class="min-w-0">
						<p class="text-[10px] font-semibold">{moment.title}</p>
						<span class="block text-[9px] leading-snug text-muted-foreground">
							{moment.volumeTitle ? `Том «${moment.volumeTitle}» · ` : ''}{moment.itemTitle}
						</span>
						<span class="block text-[9px] leading-snug text-muted-foreground tabular-nums">
							{formatDuration(moment.programTimeSeconds)} в эфире · {formatDuration(
								moment.showAtSeconds
							)} в главе
						</span>
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}
