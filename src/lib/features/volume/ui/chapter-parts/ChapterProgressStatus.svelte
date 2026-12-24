<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import type { ChapterProgressStatus } from './chapter-row';

	interface Props {
		status: ChapterProgressStatus;
	}
	let { status }: Props = $props();
</script>

<div class="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
	{#if status.kind === 'unavailable'}
		<span>{formatDuration(status.seconds)}</span>
	{:else if status.kind === 'current'}
		<span class="font-mono font-semibold text-primary">
			{formatDuration(status.seconds)} / {formatDuration(status.totalSeconds)}
		</span>
	{:else if status.kind === 'completed'}
		<span class="inline-flex items-center gap-1 font-medium text-success-600 dark:text-success-400">
			<Check class="h-3 w-3" />
			<span>{strings.volume.completedLabel}</span>
		</span>
	{:else if status.kind === 'progress'}
		<span class="font-mono">
			{formatDuration(status.seconds)} / {formatDuration(status.totalSeconds)}
		</span>
	{:else}
		<span class="font-mono">{formatDuration(status.seconds)}</span>
	{/if}
</div>
