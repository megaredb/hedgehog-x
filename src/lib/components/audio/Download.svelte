<script lang="ts">
	import { useDownloads } from '$lib/client/downloads/downloadManager.svelte';
	import { Trash2, Download as DownloadIcon, Loader2, Check, Clock } from '@lucide/svelte';
	import Button, { type ButtonSize, type ButtonVariant } from '../ui/button/button.svelte';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import type { OfflineChapter } from '$lib/client/db';
	import { audioVersionKey } from '$lib/audio-version';
	import { formatBytes } from '$lib/utils/format';
	import { cn } from '$lib/utils.js';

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
	const isDownloaded = $derived(downloadManager.isDownloaded(key));
	const isDownloading = $derived(downloadManager.isDownloading(key));
	const isQueued = $derived(downloadManager.isQueued(key));
	const stats = $derived(downloadManager.getProgress(key));

	function toggleDownload(e: MouseEvent) {
		e.stopPropagation();
		if (isDownloaded || isDownloading || isQueued) {
			downloadManager.deleteDownload(key, version?.audioUrl ?? chapter.audioUrl);
		} else if (version) {
			downloadManager.enqueueVersionDownload(chapter, version);
		} else {
			downloadManager.enqueueDownload(chapter);
		}
	}

	const expectedSizeBytes = $derived(version?.audioSizeBytes ?? chapter.audioSizeBytes ?? 0);

	const tooltipText = $derived.by(() => {
		if (isDownloaded) {
			return stats.totalBytes > 0
				? `Удалить из памяти (${formatBytes(stats.totalBytes)})`
				: 'Удалить из памяти';
		}
		if (isDownloading || isQueued) return 'Отменить загрузку';
		return expectedSizeBytes > 0
			? `Скачать для офлайн (${formatBytes(expectedSizeBytes)})`
			: 'Скачать для прослушивания оффлайн';
	});

	const buttonVariant = $derived<ButtonVariant>(isDownloading || isQueued ? 'secondary' : variant);

	const buttonClass = $derived(
		cn(
			'transition-colors duration-200',
			className,
			isDownloading && 'gap-1.5 text-primary hover:text-destructive w-[72px] px-2',
			isQueued && 'gap-1.5 text-muted-foreground hover:text-destructive w-[72px] px-2',
			isDownloaded && 'text-green-600 hover:text-destructive hover:bg-destructive/10 group/btn',
			!isDownloaded && !isDownloading && !isQueued && 'hover:text-primary'
		)
	);

	const buttonSize = $derived<ButtonSize>(isDownloading || isQueued ? 'sm' : size);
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
				onclick={(e) => {
					toggleDownload(e);
					// Compose with any existing handlers from tooltip or rest props
					if (typeof tooltipProps.onclick === 'function') tooltipProps.onclick(e);
					if (typeof rest.onclick === 'function') rest.onclick(e);
				}}
			>
				{#if isDownloaded}
					<span class="flex items-center justify-center group-hover/btn:hidden">
						<Check class="h-4.5 w-4.5" />
					</span>
					<span class="hidden items-center justify-center group-hover/btn:flex">
						<Trash2 class="h-4.5 w-4.5" />
					</span>
				{:else if isDownloading}
					<Loader2 class="h-3.5 w-3.5 shrink-0 animate-spin" />
					<span class="font-mono text-xs">{stats.percentage}%</span>
				{:else if isQueued}
					<Clock class="h-3.5 w-3.5 shrink-0" />
					<span class="font-mono text-xs">В очер.</span>
				{:else}
					<DownloadIcon class="h-4.5 w-4.5" />
				{/if}
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>
		<p>{tooltipText}</p>
	</Tooltip.Content>
</Tooltip.Root>
