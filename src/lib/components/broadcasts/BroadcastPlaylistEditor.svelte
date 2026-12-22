<script lang="ts">
	import { ArrowDown, ArrowUp, GripVertical, ImageOff, ListMusic, Plus, X } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';
	import { Button } from '$lib/components/ui/button';
	import { SvelteMap } from 'svelte/reactivity';
	import { pluralRu } from '$lib/utils/plural';
	import {
		MAX_BROADCAST_ITEMS,
		resolveBroadcastPlaylist,
		type BroadcastPlaylistResolvedRow,
		type BroadcastPlaylistRow
	} from '$lib/broadcasts/playlist';
	import type { PickerBook, PickerVersion } from './chapter-picker-search';
	import BroadcastChapterPickerDialog from './BroadcastChapterPickerDialog.svelte';

	interface Props {
		library: PickerBook[];
		items: BroadcastPlaylistRow[];
		onChange: (items: BroadcastPlaylistRow[]) => void;
	}

	let { library, items, onChange }: Props = $props();

	let dragIndex = $state<number | null>(null);
	let dragOverIndex = $state<number | null>(null);
	let announcement = $state('');
	let dialogOpen = $state(false);
	let keySeq = 0;

	const resolved = $derived(resolveBroadcastPlaylist(library, items));
	const totalDuration = $derived(resolved.reduce((sum, row) => sum + row.durationSeconds, 0));
	const remainingSlots = $derived(Math.max(0, MAX_BROADCAST_ITEMS - items.length));
	const limitReached = $derived(remainingSlots === 0);
	const versionsByChapter = $derived.by(() => {
		const map = new SvelteMap<string, PickerVersion[]>();
		for (const book of library) {
			for (const volume of book.volumes) {
				for (const chapter of volume.chapters) map.set(chapter.id, chapter.versions);
			}
		}
		return map;
	});
	const volumeInfoByChapterId = $derived.by(() => {
		const map = new SvelteMap<string, { coverUrl: string | null; totalDurationSeconds: number }>();
		for (const book of library) {
			for (const volume of book.volumes) {
				const totalDurationSeconds = volume.chapters.reduce(
					(sum, chapter) => sum + Math.max(0, chapter.durationSeconds),
					0
				);
				for (const chapter of volume.chapters) {
					map.set(chapter.id, {
						coverUrl: volume.coverUrl ?? null,
						totalDurationSeconds
					});
				}
			}
		}
		return map;
	});

	function formatDuration(seconds: number): string {
		const safe = Math.max(0, Math.floor(seconds));
		if (safe < 60) return strings.broadcasts.durationSecShort(safe);
		const hours = Math.floor(safe / 3600);
		const minutes = Math.floor((safe % 3600) / 60);
		return hours > 0
			? strings.broadcasts.durationHoursMinutes(hours, minutes)
			: strings.broadcasts.durationMinutes(minutes);
	}

	function rowLabel(row: BroadcastPlaylistResolvedRow): string {
		const title = row.title || strings.broadcasts.programUnknownChapter;
		return row.chapterNumber != null ? `${row.chapterNumber}. ${title}` : title;
	}

	function rowBreadcrumb(row: BroadcastPlaylistResolvedRow): string {
		return [row.bookTitle, row.volumeTitle].filter(Boolean).join(' · ');
	}

	function versionsFor(chapterId: string): PickerVersion[] {
		return versionsByChapter.get(chapterId) ?? [];
	}

	function applyChapters(chapterIds: string[]) {
		const selected = new Set(chapterIds);
		const existingIds = new Set(items.map((item) => item.chapterId));
		const kept = items.filter((item) => selected.has(item.chapterId));
		const additions = chapterIds
			.filter((chapterId) => !existingIds.has(chapterId))
			.slice(0, Math.max(0, MAX_BROADCAST_ITEMS - kept.length));
		const added: BroadcastPlaylistRow[] = additions.map((chapterId) => ({
			key: `new-${++keySeq}`,
			chapterId,
			versionId: 'default'
		}));
		const next = [...kept, ...added];
		if (next.length === items.length && next.every((item, index) => item === items[index])) {
			return;
		}
		onChange(next);
		announcement = strings.broadcasts.programSelectionApplied(
			`${next.length} ${pluralRu(next.length, ...strings.broadcasts.programChapterForms)}`
		);
	}

	function changeVersion(index: number, versionId: string) {
		const normalized = versionId || 'default';
		if (items[index]?.versionId === normalized) return;
		onChange(
			items.map((item, itemIndex) =>
				itemIndex === index ? { ...item, versionId: normalized } : item
			)
		);
	}

	function reorder(from: number, to: number) {
		if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return;
		const next = [...items];
		const [moved] = next.splice(from, 1);
		if (!moved) return;
		next.splice(to, 0, moved);
		onChange(next);
		announcement = strings.broadcasts.programMoved(to + 1);
	}

	function move(index: number, delta: number) {
		reorder(index, index + delta);
	}

	function removeAt(index: number) {
		const removed = resolved[index];
		if (removed) announcement = strings.broadcasts.programRemoved(rowLabel(removed));
		if (dragIndex !== null) {
			dragIndex = null;
			dragOverIndex = null;
		}
		onChange(items.filter((_, itemIndex) => itemIndex !== index));
	}

	function startDrag(event: DragEvent, index: number) {
		dragIndex = index;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', items[index]?.key ?? String(index));
		}
	}

	function overDrag(event: DragEvent, index: number) {
		if (dragIndex === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		dragOverIndex = index;
	}

	function dropDrag(event: DragEvent, index: number) {
		event.preventDefault();
		const from = dragIndex;
		dragIndex = null;
		dragOverIndex = null;
		if (from === null || from === index) return;
		reorder(from, index);
	}

	function endDrag() {
		dragIndex = null;
		dragOverIndex = null;
	}
</script>

<section class="rounded-xl border border-border/70 bg-muted/10 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			<p class="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
				<ListMusic class="h-3.5 w-3.5" />
				{strings.broadcasts.formChapterGroupLabel}
			</p>
			{#if items.length > 0}
				<span
					class="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
				>
					{items.length}
					{pluralRu(items.length, ...strings.broadcasts.programChapterForms)}
				</span>
			{/if}
		</div>
		<Button
			type="button"
			size="sm"
			variant="outline"
			class="gap-1.5"
			onclick={() => (dialogOpen = true)}
		>
			<Plus class="h-3.5 w-3.5" />
			{strings.broadcasts.programDialogTitle}
		</Button>
	</div>
	<p class="mt-1 text-[11px] text-muted-foreground">
		{strings.broadcasts.programDescription}
	</p>
	{#if limitReached}
		<p
			class="mt-2 rounded-lg border border-dashed border-border/60 p-2.5 text-[11px] text-muted-foreground"
		>
			{strings.broadcasts.programAddLimit(MAX_BROADCAST_ITEMS)}
		</p>
	{/if}

	{#if resolved.length === 0}
		<div
			class="mt-3 rounded-lg border border-dashed border-border/60 p-4 text-center text-xs text-muted-foreground"
		>
			{strings.broadcasts.programEmpty}
		</div>
	{:else}
		<ol class="mt-3 space-y-1.5" aria-label={strings.broadcasts.programListAria}>
			{#each resolved as row, index (row.key)}
				{@const versions = versionsFor(row.chapterId)}
				{@const volumeInfo = volumeInfoByChapterId.get(row.chapterId)}
				<li
					class="flex items-start gap-2 rounded-lg border bg-background/70 p-2 transition {dragOverIndex ===
						index &&
					dragIndex !== null &&
					dragIndex !== index
						? 'border-primary ring-1 ring-primary/30'
						: 'border-border/60'} {dragIndex === index ? 'opacity-60' : ''}"
					ondragover={(event) => overDrag(event, index)}
					ondrop={(event) => dropDrag(event, index)}
				>
					<button
						type="button"
						class="mt-0.5 flex h-6 w-5 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/70 transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
						draggable="true"
						tabindex="-1"
						aria-hidden="true"
						title={strings.broadcasts.programDragHint}
						ondragstart={(event) => startDrag(event, index)}
						ondragend={endDrag}
					>
						<GripVertical class="h-4 w-4" />
					</button>
					<span
						class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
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
							<p class="min-w-0 truncate text-xs font-medium" title={rowLabel(row)}>
								{rowLabel(row)}
							</p>
							{#if index === 0}
								<span
									class="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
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
						<p
							class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-muted-foreground"
						>
							{#if rowBreadcrumb(row)}
								<span class="truncate">{rowBreadcrumb(row)}</span>
								<span aria-hidden="true">·</span>
							{/if}
							{#if volumeInfo}
								<span class="whitespace-nowrap">
									{strings.broadcasts.programVolumeTotal(
										formatDuration(volumeInfo.totalDurationSeconds)
									)}
								</span>
								<span aria-hidden="true">·</span>
							{/if}
							{#if row.available && versions.length > 0}
								<label class="inline-flex max-w-full min-w-0 items-center">
									<span class="sr-only">
										{strings.broadcasts.programVoiceVersionAria(rowLabel(row))}
									</span>
									<select
										value={row.versionId}
										onchange={(event) => changeVersion(index, event.currentTarget.value)}
										class="h-6 max-w-44 rounded-md border border-border/60 bg-background px-1 text-[10px] text-muted-foreground outline-none focus:border-primary"
									>
										<option value="default">
											{strings.broadcasts.originalVersion}
										</option>
										{#each versions as version (version.versionId)}
											<option value={version.versionId}>
												{version.label}: {version.title}
											</option>
										{/each}
									</select>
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
					<div class="flex shrink-0 items-center gap-0.5">
						<button
							type="button"
							class="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
							aria-label={strings.broadcasts.programMoveUpAria(rowLabel(row))}
							title={strings.broadcasts.programMoveUpAria(rowLabel(row))}
							disabled={index === 0}
							onclick={() => move(index, -1)}
						>
							<ArrowUp class="h-3.5 w-3.5" />
						</button>
						<button
							type="button"
							class="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
							aria-label={strings.broadcasts.programMoveDownAria(rowLabel(row))}
							title={strings.broadcasts.programMoveDownAria(rowLabel(row))}
							disabled={index === resolved.length - 1}
							onclick={() => move(index, 1)}
						>
							<ArrowDown class="h-3.5 w-3.5" />
						</button>
						<button
							type="button"
							class="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
							aria-label={strings.broadcasts.programRemoveAria(rowLabel(row))}
							title={strings.broadcasts.programRemoveAria(rowLabel(row))}
							onclick={() => removeAt(index)}
						>
							<X class="h-3.5 w-3.5" />
						</button>
					</div>
				</li>
			{/each}
		</ol>
		<p class="mt-2 text-[11px] text-muted-foreground">{strings.broadcasts.programDragHint}</p>
		{#if totalDuration > 0}
			<p class="mt-1 text-[11px] text-muted-foreground">
				{strings.broadcasts.programTotalDuration(formatDuration(totalDuration))}
			</p>
		{/if}
	{/if}
	<div class="sr-only" aria-live="polite">{announcement}</div>

	<BroadcastChapterPickerDialog
		bind:open={dialogOpen}
		{library}
		remaining={remainingSlots}
		mode="edit"
		initialSelectedIds={items.map((item) => item.chapterId)}
		onAdd={applyChapters}
	/>
</section>
