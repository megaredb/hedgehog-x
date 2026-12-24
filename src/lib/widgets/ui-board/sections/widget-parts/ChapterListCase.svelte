<script lang="ts">
	import { Lock, Music } from '@lucide/svelte';
	import ChapterRow from './ChapterRow.svelte';
	import { DownloadChapterRow } from '$lib/features/downloads';
	import SelectionCheckbox from '$lib/features/broadcasts/ui/SelectionCheckbox.svelte';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { OfflineChapter, OfflineDownload } from '$lib/features/offline-db';

	/** Списки глав: VolumeChaptersTab, BroadcastChapterPickerDialog и DownloadChapterRow. */
	type ChapterListState =
		| 'default'
		| 'progress'
		| 'done'
		| 'disabled'
		| 'selected'
		| 'loading'
		| 'download-progress'
		| 'download-done';

	let { state = 'default' }: { state?: ChapterListState } = $props();

	const PICKER_ROWS = [
		{
			id: 'ch-7',
			number: 7,
			title: 'Глава 7. Тихий океан',
			durationSeconds: 1125,
			checked: true,
			locked: false
		},
		{
			id: 'ch-8',
			number: 8,
			title: 'Глава 8. Обратный путь',
			durationSeconds: 964,
			checked: true,
			locked: false
		},
		{
			id: 'ch-9',
			number: 9,
			title: 'Глава 9. За горизонтом',
			durationSeconds: 1210,
			checked: false,
			locked: true
		}
	];

	const downloadChapter: OfflineChapter = {
		id: 'ch-7',
		volumeId: 'vol-2',
		chapterNumber: 7,
		title: 'Глава 7. Тихий океан',
		audioUrl: '/demo/audio/chapter-7.mp3',
		durationSeconds: 1125,
		likesCount: 31
	};
	const downloadChapterDone: OfflineChapter = {
		...downloadChapter,
		id: 'ch-6',
		chapterNumber: 6,
		title: 'Глава 6. Старый маяк',
		durationSeconds: 930
	};
	const downloadProgress: OfflineDownload = {
		chapterId: downloadChapter.id,
		versionId: 'default',
		title: downloadChapter.title,
		audioUrl: downloadChapter.audioUrl,
		durationSeconds: downloadChapter.durationSeconds,
		volumeId: downloadChapter.volumeId,
		status: 'downloading',
		progress: 45
	};
	const downloadDone: OfflineDownload = {
		...downloadProgress,
		chapterId: downloadChapterDone.id,
		title: downloadChapterDone.title,
		audioUrl: downloadChapterDone.audioUrl,
		durationSeconds: downloadChapterDone.durationSeconds,
		status: 'downloaded',
		progress: 100
	};
	const EMPTY_IDS: ReadonlySet<string> = new Set();
	const PROGRESS_STATS = {
		percentage: 45,
		downloadedBytes: 88 * 1024 * 1024,
		totalBytes: 196 * 1024 * 1024
	};
	const DONE_STATS = {
		percentage: 100,
		downloadedBytes: 196 * 1024 * 1024,
		totalBytes: 196 * 1024 * 1024
	};
</script>

<div class="chapters-case" data-chapter-list-state={state} inert>
	{#if state === 'loading'}
		<div
			class="overflow-hidden rounded-2xl border border-border/60 bg-card text-card-foreground shadow-sm"
		>
			<ul class="divide-y divide-border/40">
				{#each [0, 1, 2] as idx (idx)}
					<li class="flex items-center justify-between p-4">
						<div class="flex flex-1 items-center gap-4">
							<Skeleton class="h-9 w-9 shrink-0 rounded-full" />
							<div class="flex-1 space-y-2">
								<Skeleton class="h-4 w-3/4 max-w-50" />
								<Skeleton class="h-3 w-1/3 max-w-30" />
							</div>
						</div>
						<Skeleton class="h-8 w-16 shrink-0 rounded-md" />
					</li>
				{/each}
			</ul>
		</div>
	{:else if state === 'selected'}
		<div class="overflow-hidden rounded-xl border border-border/60 bg-background/40">
			<div class="flex items-center bg-muted/40 px-3 py-2.5">
				<label class="flex min-w-0 flex-1 items-center gap-2.5">
					<SelectionCheckbox
						checked={false}
						indeterminate
						ariaLabel={strings.broadcasts.programDialogSelectVolumeAria('Том 2. Северный ветер')}
						onchange={() => {}}
					/>
					<span
						class="relative flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-gradient-to-br from-info-500 via-indigo-500 to-violet-600"
					>
						<Music class="h-4 w-4 text-white/80" aria-hidden="true" />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-xs font-semibold">Том 2. Северный ветер</span>
						<span class="block text-[10px] text-muted-foreground">
							Том 2 · 12 глав · 6 ч 40 мин
						</span>
					</span>
				</label>
			</div>
			<div class="border-t border-border/50">
				{#each PICKER_ROWS as row (row.id)}
					<label
						class="flex items-center gap-2.5 px-3 py-2 pl-8 text-xs transition {row.locked
							? 'cursor-not-allowed bg-muted/15'
							: 'cursor-pointer hover:bg-muted/30'}"
						aria-disabled={row.locked ? 'true' : undefined}
					>
						<SelectionCheckbox
							checked={row.checked}
							disabled={row.locked}
							ariaLabel="{row.number}. {row.title}"
							onchange={() => {}}
						/>
						<span class="min-w-0 flex-1 break-words">{row.number}. {row.title}</span>
						{#if row.locked}
							<span
								class="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground"
							>
								<Lock class="h-3 w-3" aria-hidden="true" />
								{strings.broadcasts.programDialogAlreadyPlayed}
							</span>
						{:else if row.checked}
							<span
								class="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
							>
								{strings.broadcasts.programDialogInProgram}
							</span>
						{/if}
						<span class="shrink-0 text-[10px] text-muted-foreground tabular-nums">
							{formatDuration(row.durationSeconds)}
						</span>
					</label>
				{/each}
			</div>
		</div>
	{:else if state === 'download-progress'}
		<DownloadChapterRow
			variant="active"
			volumeId="vol-2"
			bookId="book-1"
			chapter={downloadChapter}
			download={downloadProgress}
			stats={PROGRESS_STATS}
			replayChapterIds={EMPTY_IDS}
			replayChatChapterIds={EMPTY_IDS}
			broadcastChatChapterIds={EMPTY_IDS}
			onRemove={() => {}}
		/>
	{:else if state === 'download-done'}
		<DownloadChapterRow
			variant="downloaded"
			volumeId="vol-2"
			bookId="book-1"
			chapter={downloadChapterDone}
			download={downloadDone}
			stats={DONE_STATS}
			replayChapterIds={EMPTY_IDS}
			replayChatChapterIds={EMPTY_IDS}
			broadcastChatChapterIds={EMPTY_IDS}
			onRemove={() => {}}
		/>
	{:else}
		<div
			class="overflow-hidden rounded-2xl border border-border/60 bg-card text-card-foreground shadow-sm"
		>
			<ul class="divide-y divide-border/40">
				{#if state === 'progress'}
					<ChapterRow
						state="progress"
						chapterNumber={7}
						title="Глава 7. Тихий океан"
						durationSeconds={1125}
						progressSeconds={427}
						progressPercent={38}
						likes={31}
						liked
					/>
					<ChapterRow
						chapterNumber={8}
						title="Глава 8. Обратный путь"
						durationSeconds={964}
						likes={12}
					/>
				{:else if state === 'done'}
					<ChapterRow
						state="done"
						chapterNumber={6}
						title="Глава 6. Старый маяк"
						durationSeconds={930}
						progressPercent={100}
						likes={44}
						liked
					/>
					<ChapterRow
						chapterNumber={7}
						title="Глава 7. Тихий океан"
						durationSeconds={1125}
						likes={31}
					/>
				{:else if state === 'disabled'}
					<ChapterRow
						state="disabled"
						chapterNumber={9}
						title="Глава 9. За горизонтом"
						durationSeconds={1210}
						likes={0}
					/>
					<ChapterRow
						chapterNumber={8}
						title="Глава 8. Обратный путь"
						durationSeconds={964}
						likes={12}
					/>
				{:else}
					<ChapterRow
						chapterNumber={5}
						title="Глава 5. Первый шторм"
						durationSeconds={1104}
						likes={19}
					/>
					<ChapterRow
						chapterNumber={6}
						title="Глава 6. Старый маяк"
						durationSeconds={930}
						likes={44}
					/>
					<ChapterRow
						chapterNumber={7}
						title="Глава 7. Тихий океан"
						durationSeconds={1125}
						likes={31}
					/>
				{/if}
			</ul>
		</div>
	{/if}
</div>

<style>
	.chapters-case {
		width: 100%;
	}
</style>
