<script lang="ts">
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import type { MomentPreviewState } from './moments-preview.svelte';
	import type { MomentSubmission } from './moments';
	import MomentAudioPreview from './MomentAudioPreview.svelte';
	import MomentReviewForm from './MomentReviewForm.svelte';
	import MomentReviewSummary from './MomentReviewSummary.svelte';
	import MomentSubmissionHeader from './MomentSubmissionHeader.svelte';

	let {
		submission,
		isFullAdmin,
		preview
	}: {
		submission: MomentSubmission;
		isFullAdmin: boolean;
		preview: MomentPreviewState;
	} = $props();
</script>

<Card class="border-border/60">
	<MomentSubmissionHeader {submission} {isFullAdmin} />

	<CardContent class="space-y-4">
		<div class="flex flex-col gap-4 md:flex-row">
			{#if submission.illustrationUrl}
				<div class="h-32 w-24 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-muted">
					<BlurhashImage
						src={submission.illustrationUrl}
						alt={submission.illustrationCaption || submission.title}
						class="h-full w-full"
						loading="lazy"
					/>
				</div>
			{/if}

			<div class="min-w-0 flex-1 space-y-3">
				<!-- Audio preview around suggested timestamp -->
				<MomentAudioPreview {submission} {preview} />

				{#if submission.note}
					<p class="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
						Комментарий автора: {submission.note}
					</p>
				{/if}

				{#if submission.status === 'pending'}
					<MomentReviewForm {submission} {preview} />
				{:else}
					<MomentReviewSummary {submission} />
				{/if}
			</div>
		</div>
	</CardContent>
</Card>
