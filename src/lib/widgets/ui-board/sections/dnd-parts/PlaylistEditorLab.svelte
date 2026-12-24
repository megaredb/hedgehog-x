<script lang="ts">
	import { untrack } from 'svelte';
	import BroadcastPlaylistEditor from '$lib/features/broadcasts/ui/BroadcastPlaylistEditor.svelte';
	import { Button } from '$lib/shared/ui/button';
	import type { BroadcastPlaylistRow } from '$lib/entities/broadcast';
	import { createPlaylistRows, dndLibrary, type PlaylistEditorVariant } from './dnd-fixtures';

	let { variant = 'filled' }: { variant?: PlaylistEditorVariant } = $props();

	let items = $state<BroadcastPlaylistRow[]>(untrack(() => createPlaylistRows(variant)));

	function onChange(next: BroadcastPlaylistRow[]) {
		items = next;
	}

	function reset() {
		items = createPlaylistRows(variant);
	}
</script>

<div class="dnd-playlist" data-variant={variant}>
	<BroadcastPlaylistEditor library={dndLibrary} {items} {onChange} />
	<div class="dnd-lab-actions">
		<Button type="button" size="sm" variant="ghost" onclick={reset}>Сбросить пример</Button>
	</div>
</div>

<style>
	.dnd-playlist {
		width: 640px;
	}

	.dnd-lab-actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 6px;
	}
</style>
