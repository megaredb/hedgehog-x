<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { MomentSubmission } from './moments';

	let { submission }: { submission: MomentSubmission } = $props();
</script>

<div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
	<span
		>Таймкод: <strong class="font-mono text-foreground"
			>{formatDuration(submission.timestampSeconds)}</strong
		></span
	>
	<span>Название: <strong class="text-foreground">{submission.title}</strong></span>
	{#if submission.reviewComment}
		<span>Комментарий: {submission.reviewComment}</span>
	{/if}
</div>
