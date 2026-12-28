<script lang="ts">
	import { Download as DownloadIcon, Loader2, Trash2, X } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { strings } from '$lib/shared/constants';
	import { volumeDownloadAction, volumeDownloadActionLabel } from './volumeHeaderModel';

	interface Props {
		showDownload: boolean;
		isFullyDownloaded: boolean;
		versionCount: number;
		defaultVolumeSizeBytes: number;
		downloading?: boolean;
		downloadPercent?: number;
		onCancelDownload?: () => void;
		onDownload: () => void;
		onShare: () => void;
	}

	let {
		showDownload,
		isFullyDownloaded,
		versionCount,
		defaultVolumeSizeBytes,
		downloading = false,
		downloadPercent = 0,
		onCancelDownload,
		onDownload,
		onShare
	}: Props = $props();

	const action = $derived(volumeDownloadAction(isFullyDownloaded, versionCount));
	const actionLabel = $derived(volumeDownloadActionLabel(action, defaultVolumeSizeBytes));
</script>

<div class="mt-5 flex flex-wrap items-center justify-center gap-3 pt-1 sm:justify-start">
	<!-- Download all / Delete downloaded volume button -->
	{#if showDownload}
		<Button
			variant="outline"
			size="sm"
			class="group/dl min-h-11 gap-1.5 shadow-sm sm:min-h-9 {downloading
				? 'min-w-20 border-primary/40 text-primary hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive'
				: action === 'delete'
					? 'border-success-500/30 text-success-600 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive dark:text-success-400'
					: ''}"
			onclick={() => (downloading ? onCancelDownload?.() : onDownload())}
			aria-label={downloading ? strings.player.cancelDownload : undefined}
		>
			{#if downloading}
				<span class="flex items-center gap-1.5 group-hover/dl:hidden">
					<Loader2 class="h-4 w-4 shrink-0 animate-spin" />
					<span class="font-mono text-xs tabular-nums">{downloadPercent}%</span>
				</span>
				<span class="hidden items-center gap-1.5 group-hover/dl:flex">
					<X class="h-4 w-4 shrink-0" />
					{strings.player.cancelDownload}
				</span>
			{:else if action === 'delete'}
				<Trash2 class="h-4 w-4" />
			{:else if action === 'manage'}
				<DownloadIcon class="h-4 w-4 text-success-600" />
			{:else}
				<DownloadIcon class="h-4 w-4" />
			{/if}
			{#if !downloading}<span>{actionLabel}</span>{/if}
		</Button>
	{/if}

	<!-- Share button -->
	<Button
		variant="ghost"
		size="sm"
		class="min-h-11 gap-1.5 text-muted-foreground hover:text-foreground sm:min-h-9"
		onclick={onShare}
		aria-label={strings.volume.shareVolumeAria}
	>
		<ShareIcon class="h-4 w-4" />
		<span>{strings.share.title}</span>
	</Button>
</div>
