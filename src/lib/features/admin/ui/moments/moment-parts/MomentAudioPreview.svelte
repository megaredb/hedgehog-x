<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { Play } from '@lucide/svelte';
	import type { MomentPreviewState } from './moments-preview.svelte';
	import { momentPreviewStart, type MomentSubmission } from './moments';

	let { submission, preview }: { submission: MomentSubmission; preview: MomentPreviewState } =
		$props();

	function registerAudio(node: HTMLAudioElement) {
		return preview.registerAudio(node, submission.id);
	}
</script>

<div class="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-2.5">
	<Button
		type="button"
		size="sm"
		variant="secondary"
		class="h-8 gap-1.5 text-xs"
		onclick={() => preview.playPreviewAround(submission.id, preview.getEditedSeconds(submission))}
	>
		<Play class="h-3.5 w-3.5" />
		С {formatDuration(momentPreviewStart(preview.getEditedSeconds(submission)))}
	</Button>
	<audio
		use:registerAudio
		src={submission.chapterAudioUrl}
		controls
		preload="none"
		class="h-8 min-w-[200px] flex-1"
	></audio>
	{#if preview.activeAudioId === submission.id}
		<Badge variant="outline" class="text-[10px]">Предпросмотр</Badge>
	{/if}
</div>
