<script lang="ts">
	import { CheckCircle2, HardDriveDownload } from '@lucide/svelte';
	import { Progress } from '$lib/shared/ui/progress';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import { formatBytes } from '$lib/shared/lib/utils';
	import type { BroadcastReplayOfflineUi } from '$lib/features/downloads';
	import ReplayOfflineActionButtons from './list-parts/ReplayOfflineActionButtons.svelte';
	import {
		replayOfflineActions,
		type ReplayOfflineActionKey
	} from './list-parts/replay-offline-actions';

	interface Props {
		kind: string;
		offline?: BroadcastReplayOfflineUi | null;
	}

	let { kind, offline = null }: Props = $props();
	let deleteOpen = $state(false);

	const download = $derived(
		offline?.download && offline.download.kind === 'broadcast-replay' ? offline.download : null
	);
	const snapshot = $derived(offline?.snapshot ?? null);
	const error = $derived(offline?.error ?? '');
	const busy = $derived(Boolean(offline?.busy));
	const progress = $derived(
		offline?.progress ?? { percentage: 0, downloadedBytes: 0, totalBytes: 0 }
	);
	const status = $derived(download?.status ?? null);
	const totalFiles = $derived(
		download?.totalFiles ?? download?.audioFiles?.length ?? snapshot?.audioFiles.length ?? 0
	);
	const completedFiles = $derived(download?.completedFiles ?? 0);
	const percentage = $derived(
		Math.max(0, Math.min(100, Math.round(progress.percentage || download?.progress || 0)))
	);
	const sizeLabel = $derived.by(() => {
		const bytes = download?.totalBytes || progress.totalBytes || 0;
		return bytes > 0 ? formatBytes(bytes) : '';
	});
	const showActions = $derived(Boolean(download || snapshot));
	const actions = $derived(
		replayOfflineActions({
			status,
			stale: Boolean(download?.stale),
			hasDownload: Boolean(download),
			hasSnapshot: Boolean(snapshot),
			showActions
		})
	);

	async function confirmDelete() {
		if (!offline) return;
		await offline.onDelete();
		deleteOpen = false;
	}

	function runAction(key: ReplayOfflineActionKey) {
		if (!offline) return;
		if (key === 'delete') {
			deleteOpen = true;
		} else if (key === 'cancel') {
			void offline.onCancel();
		} else if (key === 'update') {
			void (download?.stale ? offline.onUpdate() : offline.onDownload());
		} else if (key === 'resume') {
			void offline.onResume();
		} else {
			void offline.onDownload();
		}
	}
</script>

{#if kind === 'published' && offline}
	<section class="mt-3 rounded-xl border border-border/50 bg-muted/20 p-3">
		<div class="flex items-start justify-between gap-2">
			<div class="min-w-0">
				<h3 class="flex items-center gap-1.5 text-xs font-semibold">
					<HardDriveDownload class="h-3.5 w-3.5 text-muted-foreground" />
					{strings.broadcasts.replayOfflineHeading}
				</h3>
				<p class="mt-1 text-[10px] leading-snug text-muted-foreground">
					{strings.broadcasts.replayOfflineDesc}
				</p>
			</div>
			{#if download?.stale}
				<span
					class="shrink-0 rounded-full bg-warning-500/15 px-2 py-0.5 text-[10px] font-semibold text-warning-700 dark:text-warning-300"
				>
					{strings.broadcasts.replayOfflineStaleBadge}
				</span>
			{/if}
		</div>

		{#if error}
			<p class="mt-2 text-[11px] leading-snug text-destructive">
				{strings.broadcasts.replayOfflineErrorPrefix}{error}
			</p>
		{/if}

		{#if status === 'queued'}
			<p class="mt-2 text-[11px] text-muted-foreground">{strings.broadcasts.replayOfflineQueued}</p>
		{:else if status === 'downloading'}
			<div class="mt-2 flex items-center gap-2">
				<Progress value={percentage} class="h-1.5 flex-1" />
				<span class="w-9 text-right font-mono text-[10px] text-primary">{percentage}%</span>
			</div>
			<p class="mt-1 text-[10px] text-muted-foreground">
				{strings.broadcasts.replayOfflineFilesProgress(completedFiles, totalFiles, percentage)}
			</p>
		{:else if status === 'downloaded' && snapshot}
			{#if download?.stale}
				<p
					class="mt-2 rounded-lg bg-warning-500/10 px-2 py-1.5 text-[10px] leading-snug text-warning-700 dark:text-warning-300"
				>
					{strings.broadcasts.replayOfflineStale}
				</p>
			{/if}
			<p class="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-success-600">
				<CheckCircle2 class="h-3.5 w-3.5" />
				{strings.broadcasts.replayOfflineReady(sizeLabel)}
			</p>
			<p class="mt-0.5 text-[10px] text-muted-foreground">
				{strings.broadcasts.replayOfflineFilesProgress(totalFiles, totalFiles, 100)}
			</p>
		{:else if status === 'error'}
			<p class="mt-2 text-[11px] text-muted-foreground">
				{download?.error ?? ''}
			</p>
		{/if}

		<ReplayOfflineActionButtons
			{actions}
			{busy}
			stale={Boolean(download?.stale)}
			onAction={runAction}
		/>
	</section>
	<ConfirmModal
		open={deleteOpen}
		title={strings.broadcasts.replayOfflineDeleteTitle}
		description={strings.broadcasts.replayOfflineDeleteDesc}
		confirmLabel={strings.broadcasts.replayOfflineDeleteBtn}
		destructive={true}
		confirming={busy}
		onConfirm={() => void confirmDelete()}
		onCancel={() => (deleteOpen = false)}
	/>
{/if}
