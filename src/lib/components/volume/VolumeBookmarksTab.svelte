<script lang="ts">
	import { audioStore } from '$lib/audio-store.svelte';
	import type { OfflineBook, OfflineBookmark, OfflineChapter, OfflineVolume } from '$lib/client/db';
	import { bookmarkService } from '$lib/client/services/bookmarkService';
	import { Button } from '$lib/components/ui/button';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import ShareClipModal from '$lib/components/share/ShareClipModal.svelte';
	import TimecodeInput from '$lib/components/audio/TimecodeInput.svelte';
	import { Input } from '$lib/components/ui/input';
	import { formatDuration } from '$lib/utils/time';
	import { formatVolumeLabel } from '$lib/utils/format';
	import {
		Bookmark,
		BookOpen,
		Clock,
		Pencil,
		Play,
		Quote,
		Scissors,
		Search,
		Trash2
	} from '@lucide/svelte';

	interface ChapterAudioVersion {
		chapterId: string;
		versionId: string;
		title: string;
		audioUrl: string;
		durationSeconds: number;
	}

	interface Props {
		bookmarks: OfflineBookmark[];
		chapters: OfflineChapter[];
		volume: OfflineVolume | undefined;
		book?: OfflineBook;
		bookId: string;
		chapterVersions?: ChapterAudioVersion[];
	}

	let { bookmarks, chapters, volume, book, bookId, chapterVersions = [] }: Props = $props();

	let bookmarkToDelete = $state<OfflineBookmark | null>(null);
	let isDeleteModalOpen = $state(false);
	let bookmarkToEdit = $state<OfflineBookmark | null>(null);
	let isEditModalOpen = $state(false);
	let editStart = $state(0);
	let editEnd = $state<number | null>(null);
	let editNote = $state('');
	let isSavingEdit = $state(false);
	let isClipModalOpen = $state(false);
	let clipTarget = $state<{
		chapterId: string;
		versionId?: string;
		chapterTitle: string;
		audioUrl?: string;
		durationSeconds: number;
		bookTitle?: string | null;
		volumeLabel?: string | null;
		initialStart: number;
		initialEnd?: number | null;
		initialNote?: string | null;
	} | null>(null);

	function openClipModal(bookmark: OfflineBookmark) {
		const chapter = chapters.find((ch) => ch.id === bookmark.chapterId);
		const versionId = bookmark.versionId ?? 'default';
		const altVersion =
			versionId !== 'default'
				? chapterVersions.find(
						(v) => v.chapterId === bookmark.chapterId && v.versionId === versionId
					)
				: undefined;
		if (!chapter) return;
		clipTarget = {
			chapterId: chapter.id,
			versionId,
			chapterTitle: altVersion?.title || chapter.title,
			audioUrl: altVersion?.audioUrl || chapter.audioUrl,
			durationSeconds: altVersion?.durationSeconds || chapter.durationSeconds,
			bookTitle: book?.title ?? null,
			volumeLabel: volume ? formatVolumeLabel(volume) : null,
			initialStart: bookmark.timestampSeconds,
			initialEnd: bookmark.endTimestampSeconds ?? null,
			initialNote: bookmark.note ?? null
		};
		isClipModalOpen = true;
	}

	let searchQuery = $state('');
	let sortBy = $state<'new' | 'old' | 'chapter'>('new');

	const chapterMap = $derived(new Map(chapters.map((chapter) => [chapter.id, chapter])));
	const sortedBookmarks = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		const filtered = query
			? bookmarks.filter((bookmark) => {
					const chapter = chapterMap.get(bookmark.chapterId);
					return [bookmark.note, chapter?.title]
						.filter(Boolean)
						.some((value) => String(value).toLowerCase().includes(query));
				})
			: bookmarks;
		return [...filtered].sort((a, b) => {
			if (sortBy === 'old') return (a.createdAt || 0) - (b.createdAt || 0);
			if (sortBy === 'chapter') {
				const chA = chapterMap.get(a.chapterId)?.chapterNumber ?? 0;
				const chB = chapterMap.get(b.chapterId)?.chapterNumber ?? 0;
				if (chA !== chB) return chA - chB;
				return a.timestampSeconds - b.timestampSeconds;
			}
			return (b.createdAt || 0) - (a.createdAt || 0);
		});
	});
	const hasMultipleVersions = $derived(
		chapterVersions.some((version) => version.versionId !== 'default')
	);

	function formatDate(timestamp: number): string {
		if (!timestamp) return '';
		return new Date(timestamp).toLocaleDateString('ru-RU', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}

	function handlePlayBookmark(bookmark: OfflineBookmark) {
		const index = chapters.findIndex((chapter) => chapter.id === bookmark.chapterId);
		if (index === -1) return;
		const versionId = bookmark.versionId ?? 'default';
		const currentVersion =
			typeof audioStore.currentTrack?.versionId === 'string'
				? audioStore.currentTrack.versionId
				: 'default';

		if (
			audioStore.currentTrack?.id === bookmark.chapterId &&
			!audioStore.currentTrack.broadcastId &&
			currentVersion === versionId
		) {
			audioStore.setClipRange(bookmark.timestampSeconds, bookmark.endTimestampSeconds);
			audioStore.seek(bookmark.timestampSeconds);
			if (!audioStore.isPlaying) audioStore.play();
			return;
		}

		const hasClip =
			bookmark.endTimestampSeconds != null &&
			bookmark.endTimestampSeconds > bookmark.timestampSeconds;

		if (versionId !== 'default') {
			const version = chapterVersions.find(
				(item) => item.chapterId === bookmark.chapterId && item.versionId === versionId
			);
			const chapter = chapters[index];
			if (!version) return;
			audioStore.setQueueAndPlay(
				[
					{
						id: chapter.id,
						title: version.title,
						url: version.audioUrl,
						duration: version.durationSeconds,
						versionId,
						artwork: volume?.coverUrl,
						blurhash: volume?.blurhash,
						album: volume?.title,
						artist: book?.title || 'Hedgehog X',
						volumeId: volume?.id,
						bookId,
						startTime: bookmark.timestampSeconds,
						clipStart: hasClip ? bookmark.timestampSeconds : null,
						clipEnd: hasClip ? bookmark.endTimestampSeconds : null
					}
				],
				0
			);
			return;
		}

		const tracks = chapters.map((chapter) => ({
			id: chapter.id,
			url: chapter.audioUrl,
			title: chapter.title,
			duration: chapter.durationSeconds,
			versionId: 'default',
			artwork: volume?.coverUrl,
			blurhash: volume?.blurhash,
			album: volume?.title,
			artist: book?.title || 'Hedgehog X',
			volumeId: volume?.id,
			bookId,
			startTime: chapter.id === bookmark.chapterId ? bookmark.timestampSeconds : 0,
			...(chapter.id === bookmark.chapterId && hasClip
				? { clipStart: bookmark.timestampSeconds, clipEnd: bookmark.endTimestampSeconds }
				: {})
		}));

		audioStore.setQueueAndPlay(tracks, index);
	}

	function openEditModal(bookmark: OfflineBookmark) {
		bookmarkToEdit = bookmark;
		editStart = bookmark.timestampSeconds;
		editEnd = bookmark.endTimestampSeconds ?? null;
		editNote = bookmark.note;
		isEditModalOpen = true;
	}

	async function saveEdit() {
		if (!bookmarkToEdit || isSavingEdit) return;
		isSavingEdit = true;
		try {
			await bookmarkService.updateBookmark(bookmarkToEdit.id, {
				timestampSeconds: editStart,
				endTimestampSeconds: editEnd,
				note: editNote
			});
			isEditModalOpen = false;
			bookmarkToEdit = null;
		} finally {
			isSavingEdit = false;
		}
	}

	function openDeleteModal(bookmark: OfflineBookmark) {
		bookmarkToDelete = bookmark;
		isDeleteModalOpen = true;
	}

	async function confirmDelete() {
		if (!bookmarkToDelete) return;
		await bookmarkService.deleteBookmark(bookmarkToDelete.id);
		isDeleteModalOpen = false;
		bookmarkToDelete = null;
	}
</script>

<div
	class="overflow-hidden rounded-2xl border border-border/60 bg-card text-card-foreground shadow-sm"
>
	{#if bookmarks.length === 0}
		<div class="flex flex-col items-center justify-center px-6 py-14 text-center">
			<div
				class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
			>
				<Bookmark class="h-7 w-7" />
			</div>
			<h2 class="text-base font-semibold">В этом томе пока нет закладок</h2>
			<p class="mt-1.5 max-w-md text-sm text-muted-foreground">
				Добавляйте закладки во время прослушивания — они появятся здесь и будут привязаны к этому
				тому.
			</p>
		</div>
	{:else}
		{#if bookmarks.length > 2}
			<div
				class="flex flex-col gap-2 border-b border-border/50 bg-muted/20 p-3 sm:flex-row sm:items-center"
			>
				<div class="relative flex-1">
					<Search
						class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
					/>
					<input
						bind:value={searchQuery}
						placeholder="Поиск по заметкам и главам…"
						class="h-8 w-full rounded-md border border-input bg-background pr-2.5 pl-8 text-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
					/>
				</div>
				<select
					bind:value={sortBy}
					aria-label="Сортировка закладок"
					class="h-8 rounded-md border border-input bg-background px-2.5 text-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30 sm:w-48"
				>
					<option value="new">Сначала новые</option>
					<option value="old">Сначала старые</option>
					<option value="chapter">По главам и таймкоду</option>
				</select>
			</div>
		{/if}
		{#if sortedBookmarks.length === 0}
			<div class="p-8 text-center text-sm text-muted-foreground">
				По запросу «{searchQuery}» ничего не найдено.
			</div>
		{:else}
			<ul class="divide-y divide-border/40">
				{#each sortedBookmarks as bookmark (bookmark.id)}
					{@const chapter = chapterMap.get(bookmark.chapterId)}
					<li class="p-4 sm:p-5">
						<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
							<div class="flex min-w-0 items-start gap-3">
								{#if volume?.coverUrl}
									<BlurhashImage
										src={volume.coverUrl}
										blurhash={volume.blurhash}
										alt={volume.title}
										width={48}
										height={64}
										loading="lazy"
										class="h-16 w-12 shrink-0 rounded-lg shadow-sm"
									/>
								{:else}
									<div
										class="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
									>
										<BookOpen class="h-5 w-5" />
									</div>
								{/if}

								<div class="min-w-0 flex-1 space-y-1">
									<div class="flex flex-wrap items-center gap-2">
										<span
											class="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary"
										>
											<Clock class="h-3 w-3" />
											<span>
												{formatDuration(bookmark.timestampSeconds)}
												{#if bookmark.endTimestampSeconds}
													– {formatDuration(bookmark.endTimestampSeconds)}
												{/if}
											</span>
										</span>
										{#if bookmark.createdAt}
											<span class="text-xs text-muted-foreground/70">
												{formatDate(bookmark.createdAt)}
											</span>
										{/if}
										{#if (bookmark.versionId ?? 'default') !== 'default' || hasMultipleVersions}
											<span
												class="text-xxs inline-flex items-center rounded-md border px-2 py-0.5 font-semibold {bookmark.versionId ===
													'default' || !bookmark.versionId
													? 'border-primary/30 bg-primary/10 text-primary'
													: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'}"
												>{bookmark.versionId === 'default' || !bookmark.versionId
													? 'Новая версия'
													: 'Старая версия'}</span
											>{/if}
									</div>

									<h3 class="truncate text-sm font-semibold text-foreground sm:text-base">
										{chapter?.title || 'Глава'}
									</h3>
									<p class="truncate text-xs text-muted-foreground">
										{volume?.title || 'Том'}
									</p>

									{#if bookmark.note}
										<div
											class="mt-1.5 flex w-fit max-w-full items-start gap-1.5 rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs text-foreground/90"
										>
											<Quote class="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
											<span class="break-words whitespace-pre-wrap italic">{bookmark.note}</span>
										</div>
									{/if}
								</div>
							</div>

							<div class="flex shrink-0 items-center justify-end gap-2">
								<Button
									size="sm"
									class="gap-1.5 rounded-xl font-medium"
									onclick={() => handlePlayBookmark(bookmark)}
								>
									<Play class="h-3.5 w-3.5 fill-current" />
									<span>Слушать фрагмент</span>
								</Button>
								{#if chapter}
									<Button
										variant="ghost"
										size="icon"
										class="h-9 w-9 rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-primary"
										onclick={() => openClipModal(bookmark)}
										title="Поделиться фрагментом"
										aria-label="Поделиться фрагментом"
									>
										<Scissors class="h-4 w-4" />
									</Button>
								{/if}
								<Button
									variant="ghost"
									size="icon"
									class="h-9 w-9 rounded-xl text-muted-foreground hover:bg-muted"
									onclick={() => openEditModal(bookmark)}
									title="Редактировать закладку"
									aria-label="Редактировать закладку"
								>
									<Pencil class="h-4 w-4" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									class="h-9 w-9 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
									onclick={() => openDeleteModal(bookmark)}
									title="Удалить закладку"
									aria-label="Удалить закладку"
								>
									<Trash2 class="h-4 w-4" />
								</Button>
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>

<BaseModal
	bind:open={isEditModalOpen}
	title="Редактировать закладку"
	description="Измените таймкод, конец фрагмента или заметку."
>
	<div class="space-y-4 py-2">
		<div class="grid grid-cols-2 gap-3">
			<TimecodeInput
				label="Начало"
				value={editStart}
				onchange={(value) => {
					editStart = value;
					if (editEnd !== null && editEnd <= value) editEnd = null;
				}}
			/>
			<div>
				<label class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
					<input
						type="checkbox"
						checked={editEnd !== null}
						onchange={(event) => {
							editEnd = event.currentTarget.checked ? editStart + 30 : null;
						}}
					/>
					Конец фрагмента
				</label>
				{#if editEnd !== null}
					<TimecodeInput
						value={editEnd}
						min={editStart + 1}
						onchange={(value) => (editEnd = value)}
					/>
				{:else}
					<p class="px-1 py-2 text-xs text-muted-foreground">До конца главы</p>
				{/if}
			</div>
		</div>
		<label class="block space-y-1.5 text-sm">
			<span class="font-medium">Заметка</span>
			<Input bind:value={editNote} maxlength={500} />
		</label>
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (isEditModalOpen = false)}>Отмена</Button>
		<Button onclick={saveEdit} disabled={isSavingEdit}>Сохранить</Button>
	{/snippet}
</BaseModal>

<ConfirmModal
	bind:open={isDeleteModalOpen}
	title="Удалить закладку?"
	description="Закладка будет удалена с этого устройства и синхронизирована с сервером."
	confirmLabel="Удалить"
	destructive
	onCancel={() => {
		isDeleteModalOpen = false;
		bookmarkToDelete = null;
	}}
	onConfirm={confirmDelete}
/>

<ShareClipModal
	bind:open={isClipModalOpen}
	target={clipTarget}
	onClose={() => {
		clipTarget = null;
	}}
/>
