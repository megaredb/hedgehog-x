<script lang="ts">
	import { Progress } from '$lib/shared/ui/progress';
	import { adminStrings } from '$lib/shared/constants';
	import { formatBytes } from '$lib/shared/lib/utils';
	import {
		driveImportItemStatusLabel,
		driveImportProgressPercent,
		isDriveImportJobActive,
		type DriveImportJobSnapshotView
	} from './drive-import';

	let { job }: { job: DriveImportJobSnapshotView } = $props();

	const progressPercent = $derived(driveImportProgressPercent(job));
	const jobActive = $derived(isDriveImportJobActive(job));
</script>

<div class="space-y-2 rounded-lg border border-border/60 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-sm font-semibold">{adminStrings.driveImportJobTitle}</p>
		<span class="font-mono text-[11px] text-muted-foreground">
			{formatBytes(job.bytesDone)} / {formatBytes(job.totalBytes)}
		</span>
	</div>
	<Progress value={progressPercent} max={100} class="h-2" />
	{#if job.error}
		<p class="text-xs text-destructive">{job.error}</p>
	{/if}
	<ul class="space-y-1.5">
		{#each job.items as item (item.fileId)}
			<li class="rounded-md border border-border/50 p-2">
				<div class="flex items-center justify-between gap-2">
					<span class="min-w-0 truncate text-xs font-medium">{item.title}</span>
					<span
						class={item.status === 'failed'
							? 'shrink-0 text-[11px] text-destructive'
							: 'shrink-0 text-[11px] text-muted-foreground'}
					>
						{driveImportItemStatusLabel(item.status)}
					</span>
				</div>
				<div class="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
					<span class="min-w-0 truncate">{item.name}</span>
					<span class="shrink-0 font-mono">
						{formatBytes(item.bytesDone)} / {formatBytes(item.size)}
					</span>
				</div>
				{#if item.error}
					<p class="mt-1 text-[11px] text-destructive">{item.error}</p>
				{/if}
			</li>
		{/each}
	</ul>
	{#if jobActive}
		<p class="text-[11px] text-muted-foreground">{adminStrings.driveImportJobRunning}</p>
	{/if}
</div>
