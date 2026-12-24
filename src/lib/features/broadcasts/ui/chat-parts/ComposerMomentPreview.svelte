<script lang="ts">
	import { ListMusic } from '@lucide/svelte';
	import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import AttachmentDismissButton from './AttachmentDismissButton.svelte';

	interface Props {
		pendingMoments: BroadcastProgramMoment[];
		onRemove: (key: string) => void;
	}

	let { pendingMoments, onRemove }: Props = $props();
</script>

{#if pendingMoments.length > 0}
	<div class="mb-2 flex flex-col gap-1.5">
		{#each pendingMoments as moment (moment.key)}
			<div class="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/5 p-2">
				<ListMusic class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
				<div class="min-w-0 flex-1">
					<p class="text-[10px] font-semibold">{moment.title}</p>
					<p class="text-[9px] leading-snug text-muted-foreground">
						{moment.volumeTitle ? `Том «${moment.volumeTitle}» · ` : ''}{moment.itemTitle}
					</p>
					<p class="text-[9px] leading-snug text-muted-foreground tabular-nums">
						{formatDuration(moment.programTimeSeconds)} в эфире · {formatDuration(
							moment.showAtSeconds
						)} в главе
					</p>
				</div>
				<AttachmentDismissButton
					label={strings.broadcasts.removeMomentAria}
					onclick={() => onRemove(moment.key)}
				/>
			</div>
		{/each}
	</div>
{/if}
