<script lang="ts">
	import { useDownloads } from '$lib/features/downloads/model/downloadManager.svelte';
	import {
		getProbedAudioSize,
		probeAudioSize
	} from '$lib/features/downloads/model/audioSizeProbe.svelte';
	import { Trash2, Download as DownloadIcon, Loader2, Check, Clock, X } from '@lucide/svelte';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button';
	import * as Tooltip from '$lib/shared/ui/tooltip/index.js';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import { audioVersionKey } from '$lib/entities/audio';
	import { formatBytes } from '$lib/shared/lib/utils';
	import { cn } from '$lib/shared/lib/cn';
	import { strings } from '$lib/shared/constants';

	interface Props {
		chapter: OfflineChapter;
		version?: {
			versionId: string;
			title: string;
			audioUrl: string;
			durationSeconds: number;
			audioSizeBytes?: number | null;
		};
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		[key: string]: unknown;
	}

	let {
		chapter,
		version,
		class: className = '',
		size = 'icon',
		variant = 'ghost',
		...rest
	}: Props = $props();

	let downloadManager = useDownloads();

	const key = $derived(audioVersionKey(chapter.id, version?.versionId ?? 'default'));
	const targetUrl = $derived(version?.audioUrl ?? chapter.audioUrl);
	const isDownloaded = $derived(downloadManager.isDownloaded(key));
	const isDownloading = $derived(downloadManager.isDownloading(key));
	const isQueued = $derived(downloadManager.isQueued(key));
	const stats = $derived(downloadManager.getProgress(key));

	function toggleDownload(e: MouseEvent) {
		e.stopPropagation();
		if (isDownloaded || isDownloading || isQueued) {
			downloadManager.deleteDownload(key, targetUrl);
		} else if (version) {
			downloadManager.enqueueVersionDownload(chapter, version);
		} else {
			downloadManager.enqueueDownload(chapter);
		}
	}

	const dbSizeBytes = $derived(version?.audioSizeBytes ?? chapter.audioSizeBytes ?? 0);
	const expectedSizeBytes = $derived(dbSizeBytes > 0 ? dbSizeBytes : getProbedAudioSize(targetUrl));
	const displaySizeBytes = $derived(
		isDownloaded ? stats.totalBytes || expectedSizeBytes : expectedSizeBytes
	);

	function ensureSizeProbed() {
		if (dbSizeBytes <= 0 && !isDownloaded) {
			void probeAudioSize(targetUrl);
		}
	}

	const tooltipText = $derived.by(() => {
		if (isDownloaded) {
			return displaySizeBytes > 0
				? strings.player.deleteFromMemoryWithSize(formatBytes(displaySizeBytes))
				: strings.player.deleteFromMemory;
		}
		if (isDownloading || isQueued) return strings.player.cancelDownload;
		return expectedSizeBytes > 0
			? strings.player.downloadOfflineWithSize(formatBytes(expectedSizeBytes))
			: strings.player.downloadOffline;
	});

	const buttonVariant = $derived<ButtonVariant>(isDownloading || isQueued ? 'secondary' : variant);
	const canExpandSize = $derived(!isDownloading && !isQueued && displaySizeBytes > 0);

	const buttonClass = $derived(
		cn(
			'transition-all duration-200',
			isDownloading && 'gap-1.5 px-2 text-primary hover:bg-destructive/10 hover:text-destructive',
			isQueued &&
				'gap-1.5 px-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
			isDownloaded && 'group/btn text-success-600 hover:bg-destructive/10 hover:text-destructive',
			!isDownloaded && !isDownloading && !isQueued && 'group/dl hover:text-primary',
			canExpandSize && 'w-auto min-w-9 gap-0 px-2.5 hover:gap-1.5 focus-visible:gap-1.5',
			className
		)
	);

	const buttonSize = $derived<ButtonSize>(
		(isDownloading || isQueued || canExpandSize) && size === 'icon' ? 'default' : size
	);
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props: tooltipProps })}
			<Button
				variant={buttonVariant}
				size={buttonSize}
				class={buttonClass}
				{...tooltipProps}
				{...rest}
				aria-label={tooltipText}
				onmouseenter={(e) => {
					ensureSizeProbed();
					if (typeof tooltipProps.onmouseenter === 'function') tooltipProps.onmouseenter(e);
				}}
				onfocus={(e) => {
					ensureSizeProbed();
					if (typeof tooltipProps.onfocus === 'function') tooltipProps.onfocus(e);
				}}
				onclick={(e) => {
					toggleDownload(e);
					if (typeof tooltipProps.onclick === 'function') tooltipProps.onclick(e);
					if (typeof rest.onclick === 'function') rest.onclick(e);
				}}
			>
				{#if isDownloaded}
					<span class="flex items-center justify-center group-hover/btn:hidden">
						<Check class="h-4 w-4" />
					</span>
					<span class="hidden items-center justify-center group-hover/btn:flex">
						<Trash2 class="h-4 w-4" />
					</span>
					{#if displaySizeBytes > 0}
						<span
							class="max-w-0 overflow-hidden font-mono text-[11px] whitespace-nowrap opacity-0 transition-all duration-200 group-hover/btn:max-w-24 group-hover/btn:opacity-100 group-focus-visible/btn:max-w-24 group-focus-visible/btn:opacity-100"
						>
							{formatBytes(displaySizeBytes)}
						</span>
					{/if}
				{:else if isDownloading}
					<span class="flex items-center gap-1.5 group-hover/dl:hidden">
						<Loader2 class="h-3.5 w-3.5 shrink-0 animate-spin" />
						<span class="font-mono text-xs">{stats.percentage}%</span>
					</span>
					<span class="hidden items-center gap-1.5 group-hover/dl:flex">
						<X class="h-3.5 w-3.5 shrink-0" />
						{strings.player.cancelDownload}
					</span>
				{:else if isQueued}
					<span class="flex items-center gap-1.5 group-hover/dl:hidden">
						<Clock class="h-3.5 w-3.5 shrink-0" />
						<span class="font-mono text-xs">{strings.player.inQueueShort}</span>
					</span>
					<span class="hidden items-center gap-1.5 group-hover/dl:flex">
						<X class="h-3.5 w-3.5 shrink-0" />
						{strings.player.cancelDownload}
					</span>
				{:else}
					<DownloadIcon class="h-4 w-4 shrink-0" />
					{#if expectedSizeBytes > 0}
						<span
							class="max-w-0 overflow-hidden font-mono text-[11px] whitespace-nowrap opacity-0 transition-all duration-200 group-hover/dl:max-w-24 group-hover/dl:opacity-100 group-focus-visible/dl:max-w-24 group-focus-visible/dl:opacity-100"
						>
							{formatBytes(expectedSizeBytes)}
						</span>
					{/if}
				{/if}
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>
		<p>{tooltipText}</p>
	</Tooltip.Content>
</Tooltip.Root>
