<script lang="ts">
	import { untrack } from 'svelte';
	import BroadcastProgramPanel from '$lib/features/broadcasts/ui/BroadcastProgramPanel.svelte';
	import { Button } from '$lib/shared/ui/button';
	import {
		getBroadcastProgramListenProgress,
		type BroadcastPlaylistItem
	} from '$lib/entities/broadcast';
	import {
		buildProgramItem,
		createListenerSegments,
		createProgramItems,
		dndLibrary,
		dndProgramHostCurrentId,
		dndProgramListenerCurrentId
	} from './dnd-fixtures';

	type Mode = 'host' | 'listener';

	let { initialMode = 'host' }: { initialMode?: Mode } = $props();

	let mode = $state<Mode>(untrack(() => initialMode));
	let items = $state<BroadcastPlaylistItem[]>(createProgramItems());
	let currentItemId = $state<string | null>(
		untrack(() => (initialMode === 'host' ? dndProgramHostCurrentId : dndProgramListenerCurrentId))
	);
	let addedSeq = 0;

	const progress = $derived(
		mode === 'host'
			? getBroadcastProgramListenProgress(items, [], { currentItemId })
			: getBroadcastProgramListenProgress(items, createListenerSegments(items), { currentItemId })
	);

	function existingId(preferred: string): string | null {
		return items.some((item) => item.id === preferred) ? preferred : (items[0]?.id ?? null);
	}

	function setMode(next: Mode) {
		mode = next;
		currentItemId =
			next === 'host'
				? existingId(dndProgramHostCurrentId)
				: existingId(dndProgramListenerCurrentId);
	}

	function reset() {
		items = createProgramItems();
		addedSeq = 0;
		currentItemId = mode === 'host' ? dndProgramHostCurrentId : dndProgramListenerCurrentId;
	}

	function handleSwitch(itemId: string): boolean {
		if (mode !== 'host' || !items.some((item) => item.id === itemId)) return false;
		currentItemId = itemId;
		return true;
	}

	function handleReorder(ids: string[]): boolean {
		const byId = new Map(items.map((item) => [item.id, item]));
		const next = ids
			.map((id) => byId.get(id))
			.filter((item): item is BroadcastPlaylistItem => Boolean(item));
		if (next.length !== items.length) return false;
		items = next.map((item, index) => ({ ...item, position: index }));
		return true;
	}

	function handleRemove(itemId: string): boolean {
		if (itemId === currentItemId || !items.some((item) => item.id === itemId)) return false;
		items = items
			.filter((item) => item.id !== itemId)
			.map((item, index) => ({ ...item, position: index }));
		return true;
	}

	function handleAdd(chapterIds: string[]): boolean {
		const existing = new Set(items.map((item) => item.chapterId));
		const additions = chapterIds
			.filter((chapterId) => !existing.has(chapterId))
			.map((chapterId) =>
				buildProgramItem(chapterId, items.length, { id: `ub-dnd-added-${++addedSeq}` })
			);
		if (additions.length === 0) return true;
		items = [...items, ...additions].map((item, index) => ({ ...item, position: index }));
		return true;
	}
</script>

<div class="dnd-program-lab" data-mode={mode}>
	<div class="dnd-lab-toolbar" role="group" aria-label="Режим панели программы">
		<Button
			type="button"
			size="sm"
			variant={mode === 'host' ? 'default' : 'outline'}
			aria-pressed={mode === 'host'}
			onclick={() => setMode('host')}>Ведущий · live · правка</Button
		>
		<Button
			size="sm"
			type="button"
			variant={mode === 'listener' ? 'default' : 'outline'}
			aria-pressed={mode === 'listener'}
			onclick={() => setMode('listener')}>Слушатель · replay</Button
		>
		<Button type="button" size="sm" variant="ghost" onclick={reset}>Сбросить пример</Button>
	</div>
	<div class="dnd-program-panel">
		<BroadcastProgramPanel
			{items}
			{currentItemId}
			kind={mode === 'host' ? 'live' : 'published'}
			{progress}
			library={dndLibrary}
			canSwitch={mode === 'host'}
			canEdit={mode === 'host'}
			onSwitch={handleSwitch}
			onAdd={handleAdd}
			onRemove={handleRemove}
			onReorder={handleReorder}
		/>
	</div>
</div>

<style>
	.dnd-program-lab {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.dnd-lab-toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.dnd-program-panel {
		width: 430px;
	}
</style>
