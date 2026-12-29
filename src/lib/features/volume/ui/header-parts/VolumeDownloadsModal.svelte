<script lang="ts">
	import type { OfflineChapter, OfflineVolume } from '$lib/features/offline-db';
	import { getProbedAudioSize } from '$lib/features/downloads';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { formatBytes } from '$lib/shared/lib/utils';
	import { Download as DownloadIcon, XCircle } from '@lucide/svelte';
	import {
		downloadsForVersion,
		hasDownloadedInVolume,
		versionChapterTotal,
		versionSizeBytes,
		type VolumeChapterVersion,
		type VolumeDownloadRecord,
		type VolumeVersionOption
	} from './volumeHeaderModel';

	interface Props {
		open: boolean;
		volume: OfflineVolume | undefined;
		chapters: OfflineChapter[];
		chapterVersions: VolumeChapterVersion[];
		versions: VolumeVersionOption[];
		downloads: VolumeDownloadRecord[];
		onDownloadVersion: (versionId: string) => void;
		onDeleteVersion: (versionId: string) => void;
		onDownloadAll: () => void;
		onRequestDeleteAll: () => void;
	}

	let {
		open = $bindable(false),
		volume,
		chapters,
		chapterVersions,
		versions,
		downloads,
		onDownloadVersion,
		onDeleteVersion,
		onDownloadAll,
		onRequestDeleteAll
	}: Props = $props();

	const chapterIds = $derived(new Set(chapters.map((chapter) => chapter.id)));
	const hasDownloaded = $derived(hasDownloadedInVolume(downloads, volume?.id, chapterIds));

	const rows = $derived(
		versions.map((version) => {
			const versionDownloads = downloadsForVersion(downloads, volume?.id, chapterIds, version.id);
			return {
				version,
				downloadedCount: versionDownloads.filter((item) => item.status === 'downloaded').length,
				hasDownloads: versionDownloads.length > 0,
				total: versionChapterTotal(version.id, chapters.length, chapterVersions),
				sizeBytes: versionSizeBytes(version.id, chapters, chapterVersions, getProbedAudioSize)
			};
		})
	);
</script>

<BaseModal
	bind:open
	title={strings.volume.volumeDownloadsTitle}
	description={strings.volume.volumeDownloadsDesc}
	widthClass="sm:max-w-lg"
>
	<div class="space-y-3 py-2">
		{#each rows as row (row.version.id)}
			<div class="rounded-xl border border-border/60 p-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<p class="text-sm font-semibold">{row.version.label}</p>
						<p class="text-xs text-muted-foreground">
							{strings.volume.downloadedCountOfTotal(row.downloadedCount, row.total)}
							{#if row.sizeBytes > 0}
								· {formatBytes(row.sizeBytes)}
							{/if}
						</p>
					</div>
					<div class="flex gap-2">
						<Button size="sm" variant="outline" onclick={() => onDownloadVersion(row.version.id)}>
							<DownloadIcon class="mr-1.5 h-3.5 w-3.5" />
							{strings.volume.downloadBtn}
						</Button>
						{#if row.hasDownloads}
							<Button
								size="sm"
								variant="ghost"
								class="text-muted-foreground hover:text-destructive"
								onclick={() => onDeleteVersion(row.version.id)}
							>
								<XCircle class="mr-1.5 h-3.5 w-3.5" />
								{strings.common.delete}
							</Button>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>

	{#snippet footer()}
		<Button variant="outline" onclick={() => (open = false)}>{strings.common.close}</Button>
		<Button variant="outline" onclick={onDownloadAll}>{strings.volume.downloadAllBtn}</Button>
		{#if hasDownloaded}
			<Button variant="destructive" onclick={onRequestDeleteAll}>
				{strings.downloads.deleteAllBtn}
			</Button>
		{/if}
	{/snippet}
</BaseModal>
