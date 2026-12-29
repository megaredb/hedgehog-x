<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import { CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { formatRelativeTime } from '$lib/shared/lib/utils';
	import type { MomentSubmission } from './moments';
	import MomentTimecodeAccessActions from './MomentTimecodeAccessActions.svelte';

	let { submission, isFullAdmin }: { submission: MomentSubmission; isFullAdmin: boolean } =
		$props();
</script>

<CardHeader class="pb-3">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div class="space-y-1">
			<div class="flex flex-wrap items-center gap-2">
				<CardTitle class="text-base">{submission.bookTitle} · {submission.volumeTitle}</CardTitle>
				<Badge variant="outline" class="font-mono text-[11px]">
					Глава {submission.chapterNumber}: {submission.chapterTitle}
				</Badge>
				{#if submission.versionId !== 'default'}
					<Badge variant="secondary" class="text-[10px]">{submission.versionId}</Badge>
				{/if}
			</div>
			<CardDescription class="flex flex-wrap items-center gap-2 text-xs">
				<span>От: <strong>{submission.userName}</strong></span>
				{#if submission.userTimecodeAccess === 'whitelist'}
					<Badge class="bg-success-500/15 text-success-600 dark:text-success-400">
						Белый список
					</Badge>
				{:else if submission.userTimecodeAccess === 'blacklist'}
					<Badge variant="destructive">Чёрный список</Badge>
				{/if}
				<span>· {formatRelativeTime(new Date(submission.createdAt))}</span>
			</CardDescription>
		</div>

		{#if isFullAdmin}
			<MomentTimecodeAccessActions
				userId={submission.userId}
				access={submission.userTimecodeAccess}
			/>
		{/if}
	</div>
</CardHeader>
