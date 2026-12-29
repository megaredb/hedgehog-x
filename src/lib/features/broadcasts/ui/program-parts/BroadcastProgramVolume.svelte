<script lang="ts">
	import { GripVertical, ImageOff } from '@lucide/svelte';
	import { cn, formatDuration, pluralRu } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import type {
		BroadcastPlaylistItem,
		BroadcastProgramListenProgress
	} from '$lib/entities/broadcast';
	import BroadcastProgramChapterRow from './BroadcastProgramChapterRow.svelte';
	import BroadcastProgramMoveButton from './BroadcastProgramMoveButton.svelte';
	import type { ProgramVolumeGroup } from './program-panel-groups';
	import type { ProgramReorder } from './program-reorder.svelte';

	interface Props {
		group: ProgramVolumeGroup;
		groupIndex: number;
		activeItemId: string | null;
		currentBadge: string;
		progress: BroadcastProgramListenProgress;
		canSwitch: boolean;
		canEdit: boolean;
		canReorder: boolean;
		reorder: ProgramReorder;
		switchingItemId: string | null;
		removingItemId: string | null;
		adding: boolean;
		onSwitch: (itemId: string) => void;
		onRemove?: (item: BroadcastPlaylistItem) => void;
	}

	let {
		group,
		groupIndex,
		activeItemId,
		currentBadge,
		progress,
		canSwitch,
		canEdit,
		canReorder,
		reorder,
		switchingItemId,
		removingItemId,
		adding,
		onSwitch,
		onRemove
	}: Props = $props();

	const volumeReorderable = $derived(reorder.isVolumeReorderable(group));
</script>

<div
	role="group"
	data-program-volume-key={group.key}
	aria-label={group.volumeTitle}
	class={cn(
		'overflow-hidden rounded-xl border border-border/60 bg-background/45',
		reorder.dragOverVolumeKey === group.key && 'ring-2 ring-primary/60'
	)}
	ondragover={(event) => reorder.overVolume(event, groupIndex)}
	ondrop={(event) => reorder.dropVolume(event, groupIndex)}
>
	<div class="flex items-center gap-2.5 bg-muted/30 px-2.5 py-2">
		{#if canReorder}
			{#if volumeReorderable}
				<button
					type="button"
					draggable="true"
					class="flex w-5 shrink-0 cursor-grab touch-none items-center justify-center self-stretch rounded text-muted-foreground/70 transition select-none hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:opacity-30"
					disabled={reorder.reordering}
					aria-label={strings.broadcasts.programVolumeDragAria(group.volumeTitle)}
					title={strings.broadcasts.programVolumeDragAria(group.volumeTitle)}
					onpointerdown={(event) => reorder.startVolumePointerDrag(event, group)}
					ondragstart={(event) => reorder.startVolumeDrag(event, group)}
					ondragend={reorder.clearDragState}
				>
					<GripVertical class="size-4" />
				</button>
			{:else}
				<span class="w-5 shrink-0" aria-hidden="true"></span>
			{/if}
		{/if}
		{#if group.coverUrl}
			<img
				src={group.coverUrl}
				alt={group.volumeTitle}
				class="h-14 w-10 shrink-0 rounded-md border border-border/50 object-cover"
				loading="lazy"
			/>
		{:else}
			<span
				class="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted"
			>
				<ImageOff class="h-4 w-4 text-muted-foreground/50" />
			</span>
		{/if}
		<div class="min-w-0 flex-1">
			<p class="text-[8px] font-bold tracking-wide text-muted-foreground uppercase">
				{group.bookTitle}
			</p>
			<p class="truncate text-xs font-bold" title={group.volumeTitle}>
				{group.volumeTitle}
			</p>
			<p class="mt-0.5 flex flex-wrap items-center gap-x-1 text-[9px] text-muted-foreground">
				<span>
					{group.rows.length}
					{pluralRu(group.rows.length, ...strings.broadcasts.programChapterForms)} в программе
				</span>
				{#if group.volumeDurationSeconds && group.volumeDurationSeconds > 0}
					<span aria-hidden="true">·</span>
					<span>
						{strings.broadcasts.programVolumeTotal(formatDuration(group.volumeDurationSeconds))}
					</span>
				{/if}
			</p>
		</div>
		{#if canReorder && volumeReorderable}
			<div class="flex shrink-0 flex-col gap-0.5">
				<BroadcastProgramMoveButton
					direction="up"
					label={strings.broadcasts.programVolumeMoveUpAria(group.volumeTitle)}
					disabled={reorder.reordering || !reorder.canMoveVolume(groupIndex, -1)}
					onclick={() => reorder.moveVolume(groupIndex, -1)}
				/>
				<BroadcastProgramMoveButton
					direction="down"
					label={strings.broadcasts.programVolumeMoveDownAria(group.volumeTitle)}
					disabled={reorder.reordering || !reorder.canMoveVolume(groupIndex, 1)}
					onclick={() => reorder.moveVolume(groupIndex, 1)}
				/>
			</div>
		{/if}
	</div>
	<ol class="space-y-1 px-2 py-2" aria-label={strings.broadcasts.pageProgramListAria}>
		{#each group.rows as row (row.item.id || `${row.item.position}-${row.index}`)}
			<BroadcastProgramChapterRow
				{row}
				{activeItemId}
				{currentBadge}
				{progress}
				{canSwitch}
				{canEdit}
				{canReorder}
				{reorder}
				{switchingItemId}
				{removingItemId}
				{adding}
				{onSwitch}
				{onRemove}
			/>
		{/each}
	</ol>
</div>
