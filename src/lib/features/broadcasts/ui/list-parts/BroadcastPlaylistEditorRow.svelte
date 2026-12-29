<script lang="ts">
	import { ArrowDown, ArrowUp, GripVertical, ImageOff, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { formatBroadcastDuration as formatDuration } from '$lib/shared/lib/utils';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import type { BroadcastPlaylistResolvedRow } from '$lib/entities/broadcast';
	import type { PickerVersion } from '../chapter-picker-search';
	import type { PickerVolumeInfo } from './picker-library';
	import { playlistRowBreadcrumb, playlistRowLabel } from './playlist-editing';

	interface Props {
		row: BroadcastPlaylistResolvedRow;
		index: number;
		total: number;
		versions: PickerVersion[];
		volumeInfo: PickerVolumeInfo | undefined;
		dragging: boolean;
		dragOver: boolean;
		locked?: boolean;
		onMove: (index: number, delta: number) => void;
		onRemove: (index: number) => void;
		onVersionChange: (index: number, versionId: string) => void;
		onDragStart: (event: DragEvent, index: number) => void;
		onDragOver: (event: DragEvent, index: number) => void;
		onDrop: (event: DragEvent, index: number) => void;
		onDragEnd: () => void;
	}

	let {
		row,
		index,
		total,
		versions,
		volumeInfo,
		dragging,
		dragOver,
		locked = false,
		onMove,
		onRemove,
		onVersionChange,
		onDragStart,
		onDragOver,
		onDrop,
		onDragEnd
	}: Props = $props();

	const label = $derived(playlistRowLabel(row, strings.broadcasts.programUnknownChapter));
	const breadcrumb = $derived(playlistRowBreadcrumb(row));

	const versionOptions = $derived([
		{ value: 'default', label: strings.broadcasts.originalVersion },
		...versions.map((version) => ({
			value: version.versionId,
			label: `${version.label}: ${version.title}`
		}))
	]);
</script>

<li
	class="flex flex-wrap items-stretch gap-2 rounded-lg border bg-background/70 p-2 transition {dragOver
		? 'border-primary ring-1 ring-primary/30'
		: 'border-border/60'} {dragging ? 'opacity-60' : ''}"
	ondragover={(event) => onDragOver(event, index)}
	ondrop={(event) => onDrop(event, index)}
>
	<button
		type="button"
		class="flex w-7 shrink-0 cursor-grab items-center justify-center self-stretch rounded text-muted-foreground/70 transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
		draggable={!locked}
		data-drawer-swipe-ignore
		tabindex="-1"
		aria-hidden="true"
		title={strings.broadcasts.programDragHint}
		ondragstart={(event) => onDragStart(event, index)}
		ondragend={onDragEnd}
	>
		<GripVertical class="h-4 w-4" />
	</button>
	<span
		class="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
	>
		{index + 1}
	</span>
	<span
		class="relative mt-0.5 flex h-12 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-muted"
	>
		{#if volumeInfo?.coverUrl}
			<img
				src={volumeInfo.coverUrl}
				alt={row.volumeTitle ?? ''}
				class="h-full w-full object-cover"
				loading="lazy"
			/>
		{:else}
			<ImageOff class="h-4 w-4 text-muted-foreground/50" />
		{/if}
	</span>
	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap items-center gap-1.5">
			<p class="min-w-0 truncate text-xs font-medium" title={label}>
				{label}
			</p>
			{#if index === 0}
				<span class="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
					>{strings.broadcasts.programFirstBadge}</span
				>
			{/if}
			{#if !row.available}
				<span
					class="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[9px] font-semibold text-destructive"
					>{strings.broadcasts.programUnavailableBadge}</span
				>
			{/if}
		</div>
		<p class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-muted-foreground">
			{#if breadcrumb}
				<span class="truncate">{breadcrumb}</span>
				<span aria-hidden="true">·</span>
			{/if}
			{#if volumeInfo}
				<span class="whitespace-nowrap">
					{strings.broadcasts.programVolumeTotal(formatDuration(volumeInfo.totalDurationSeconds))}
				</span>
				<span aria-hidden="true">·</span>
			{/if}
			{#if row.available && versions.length > 0 && !locked}
				<label class="inline-flex max-w-full min-w-0 items-center">
					<span class="sr-only">
						{strings.broadcasts.programVoiceVersionAria(label)}
					</span>
					<EntitySelect
						value={row.versionId}
						options={versionOptions}
						onValueChange={(value) => onVersionChange(index, value)}
					/>
				</label>
			{:else}
				<span>{row.versionLabel ?? strings.broadcasts.originalVersion}</span>
			{/if}
			{#if row.durationSeconds > 0}
				<span aria-hidden="true">·</span>
				<span>{formatDuration(row.durationSeconds)}</span>
			{/if}
		</p>
		{#if !row.available}
			<p class="mt-1 text-[10px] leading-snug text-destructive">
				{strings.broadcasts.programUnavailable}
			</p>
		{/if}
	</div>
	<div
		class="flex shrink-0 items-stretch gap-0.5 self-stretch max-[620px]:basis-full max-[620px]:justify-end max-[620px]:border-t max-[620px]:border-border/60 max-[620px]:pt-1"
		data-drawer-swipe-ignore
	>
		<button
			type="button"
			class="flex min-h-10 w-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
			aria-label={strings.broadcasts.programMoveUpAria(label)}
			title={strings.broadcasts.programMoveUpAria(label)}
			disabled={locked || index === 0}
			onclick={() => onMove(index, -1)}
		>
			<ArrowUp class="h-4 w-4" />
		</button>
		<button
			type="button"
			class="flex min-h-10 w-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
			aria-label={strings.broadcasts.programMoveDownAria(label)}
			title={strings.broadcasts.programMoveDownAria(label)}
			disabled={locked || index === total - 1}
			onclick={() => onMove(index, 1)}
		>
			<ArrowDown class="h-4 w-4" />
		</button>
		<button
			type="button"
			class="flex min-h-10 w-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
			aria-label={strings.broadcasts.programRemoveAria(label)}
			title={strings.broadcasts.programRemoveAria(label)}
			disabled={locked}
			onclick={() => onRemove(index)}
		>
			<X class="h-4 w-4" />
		</button>
	</div>
</li>
