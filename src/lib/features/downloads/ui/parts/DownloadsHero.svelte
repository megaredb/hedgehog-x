<script lang="ts">
	import { HardDriveDownload } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { formatBytes } from '$lib/shared/lib/utils';

	interface Props {
		totalSavedBytes?: number;
	}

	let { totalSavedBytes = 0 }: Props = $props();
</script>

<header class="mb-8">
	<div class="mb-2 flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<HardDriveDownload class="h-8 w-8 text-primary" aria-hidden="true" />
			<h1 class="text-3xl font-bold tracking-tight">{strings.downloads.heading}</h1>
		</div>
		{#if totalSavedBytes > 0}
			<span
				class="inline-flex items-center rounded-xl border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
			>
				{strings.downloads.usedOnDevice(formatBytes(totalSavedBytes))}
			</span>
		{/if}
	</div>
	<p class="mb-3 text-muted-foreground">{strings.downloads.subtitle}</p>
	<p
		class="rounded-xl border border-border/60 bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground"
	>
		{strings.downloads.domainNotice}
	</p>
</header>
