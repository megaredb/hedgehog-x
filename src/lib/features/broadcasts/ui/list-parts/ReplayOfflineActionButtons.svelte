<script lang="ts">
	import { HardDriveDownload, RefreshCw, Trash2, XCircle } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		isStandaloneReplayDownload,
		type ReplayOfflineActionKey
	} from './replay-offline-actions';

	interface Props {
		actions: ReplayOfflineActionKey[];
		busy: boolean;
		stale: boolean;
		onAction: (key: ReplayOfflineActionKey) => void;
	}

	let { actions, busy, stale, onAction }: Props = $props();
	const standalone = $derived(isStandaloneReplayDownload(actions));

	function variant(key: ReplayOfflineActionKey): 'default' | 'outline' | 'ghost' {
		if (key === 'delete') return 'ghost';
		if (key === 'cancel' || key === 'resume') return 'outline';
		if (key === 'update') return stale ? 'default' : 'outline';
		return 'default';
	}

	function label(key: ReplayOfflineActionKey): string {
		switch (key) {
			case 'cancel':
				return strings.broadcasts.replayOfflineCancelBtn;
			case 'delete':
				return strings.broadcasts.replayOfflineDeleteBtn;
			case 'update':
				return strings.broadcasts.replayOfflineUpdateBtn;
			case 'resume':
				return strings.broadcasts.replayOfflineResumeBtn;
			default:
				return strings.broadcasts.replayOfflineDownloadBtn;
		}
	}
</script>

{#if standalone}
	<Button
		class="mt-2 h-8 w-full text-[11px] sm:w-auto"
		size="sm"
		loading={busy}
		disabled={busy}
		onclick={() => onAction('download')}
	>
		<HardDriveDownload class="mr-1.5 h-3.5 w-3.5" />
		{label('download')}
	</Button>
{:else}
	<div class="mt-2 flex flex-wrap gap-1.5">
		{#each actions as key (key)}
			<Button
				size="sm"
				variant={variant(key)}
				class="h-8 text-[11px] {key === 'delete'
					? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
					: ''}"
				loading={busy}
				disabled={busy}
				onclick={() => onAction(key)}
			>
				{#if key === 'cancel'}
					<XCircle class="mr-1.5 h-3.5 w-3.5" />
				{:else if key === 'delete'}
					<Trash2 class="mr-1.5 h-3.5 w-3.5" />
				{:else if key === 'download'}
					<HardDriveDownload class="mr-1.5 h-3.5 w-3.5" />
				{:else}
					<RefreshCw class="mr-1.5 h-3.5 w-3.5" />
				{/if}
				{label(key)}
			</Button>
		{/each}
	</div>
{/if}
