<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { audioStore } from '$lib/audio-store.svelte';
	import type { Track } from '$lib/html-audio.js';
	import {
		db,
		type OfflineBookmark,
		type OfflineChapter,
		type OfflineVolume,
		type OfflineBook
	} from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import { bookmarkService } from '$lib/client/services/bookmarkService';
	import { shareBookmarkClip } from '$lib/client/services/clipShare';
	import { useSession } from '$lib/client/session.svelte';
	import { resolveClipRangeForBookmark } from '$lib/clips/domain';
	import { syncService } from '$lib/client/services/syncService';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import BookmarkEditorModal, {
		type BookmarkEditorTarget,
		type BookmarkSavePayload
	} from '$lib/components/bookmarks/BookmarkEditorModal.svelte';
	import { PaginationBar } from '$lib/components/ui/pagination';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { strings } from '$lib/constants/strings';
	import {
		Bookmark,
		Check,
		Clock,
		Crown,
		Eye,
		EyeOff,
		Loader2,
		Pencil,
		Play,
		Trash2,
		BookOpen,
		Quote,
		Search,
		Share2,
		X
	} from '@lucide/svelte';
	import { formatDuration } from '$lib/utils/time';
	import { formatVolumeLabel } from '$lib/utils/format';

	interface EnrichedBookmark extends OfflineBookmark {
		chapter?: OfflineChapter;
		volume?: OfflineVolume;
		book?: OfflineBook;
		version?: import('$lib/client/db').OfflineChapterAudioVersion;
		hasMultipleVersions?: boolean;
	}

	const bookmarksQuery = useDexie(
		async () => {
			const bms = await db.bookmarks.toArray();
			bms.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

			const versionRows = await db.chapterAudioVersions.toArray();
			const alternativeChapterIds = [
				...new Set(
					versionRows
						.filter((version) => version.versionId !== 'default')
						.map((version) => version.chapterId)
				)
			];
			const alternativeChapters = await db.chapters.bulkGet(alternativeChapterIds);
			const alternativeVolumeIds = new Set(
				alternativeChapters.filter(Boolean).map((chapter) => chapter!.volumeId)
			);
			const enriched: EnrichedBookmark[] = await Promise.all(
				bms.map(async (bm) => {
					const chapter = await db.chapters.get(bm.chapterId);
					const volume = chapter ? await db.volumes.get(chapter.volumeId) : undefined;
					const book = volume ? await db.books.get(volume.bookId) : undefined;
					const version = versionRows.find(
						(v) => v.chapterId === bm.chapterId && v.versionId === (bm.versionId ?? 'default')
					);
					return {
						...bm,
						chapter,
						volume,
						book,
						version,
						hasMultipleVersions: volume ? alternativeVolumeIds.has(volume.id) : false
					};
				})
			);
			return enriched;
		},
		() => [] as EnrichedBookmark[]
	);

	let bookmarkToDelete = $state<EnrichedBookmark | null>(null);
	let isDeleteModalOpen = $state(false);
	let bookmarkToEdit = $state<EnrichedBookmark | null>(null);
	let editTarget = $state<BookmarkEditorTarget | null>(null);
	let isEditModalOpen = $state(false);
	let isSavingEdit = $state(false);
	const session = useSession();
	let sharingBookmarkId = $state<string | null>(null);
	let copiedBookmarkId = $state<string | null>(null);
	let shareErrorModalOpen = $state(false);
	let shareErrorText = $state('');
	let shareNeedsSub = $state(false);
	let sharedClips = $state<Record<string, { id: string; isPublic: boolean }>>({});

	const canShareClip = $derived(Boolean(page.data.subscriptionActive || page.data.isAdmin));

	function clipKey(
		chapterId: string,
		versionId: string | null | undefined,
		start: number,
		end: number | null | undefined
	): string {
		return `${chapterId}|${versionId ?? 'default'}|${start}|${end ?? ''}`;
	}

	function itemClipKey(item: EnrichedBookmark): string | null {
		if (!item.chapter) return null;
		const range = resolveClipRangeForBookmark({
			timestampSeconds: item.timestampSeconds,
			endTimestampSeconds: item.endTimestampSeconds ?? null,
			durationSeconds: item.version?.durationSeconds ?? item.chapter.durationSeconds ?? null
		});
		return clipKey(item.chapter.id, item.versionId, range.startSeconds, range.endSeconds);
	}

	function sharedClipFor(item: EnrichedBookmark): { id: string; isPublic: boolean } | null {
		const key = itemClipKey(item);
		return key ? (sharedClips[key] ?? null) : null;
	}

	async function loadSharedClips() {
		if (!session.user || !canShareClip) return;
		try {
			const res = await fetch('/api/clips');
			if (!res.ok) return;
			const payload = (await res.json()) as {
				clips?: Array<{
					id: string;
					chapterId: string;
					versionId: string;
					startSeconds: number;
					endSeconds: number;
					isPublic: boolean;
				}>;
			};
			const map: Record<string, { id: string; isPublic: boolean }> = {};
			for (const clip of payload.clips ?? []) {
				map[clipKey(clip.chapterId, clip.versionId, clip.startSeconds, clip.endSeconds)] = {
					id: clip.id,
					isPublic: clip.isPublic
				};
			}
			sharedClips = map;
		} catch {
			// ignore network errors
		}
	}

	async function copySharedLink(id: string, item: EnrichedBookmark) {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(`${window.location.origin}/bookmarks/${id}`);
			copiedBookmarkId = item.id;
			setTimeout(() => {
				if (copiedBookmarkId === item.id) copiedBookmarkId = null;
			}, 2500);
		} catch {
			// ignore clipboard errors
		}
	}

	async function setClipVisibility(item: EnrichedBookmark, isPublic: boolean) {
		const key = itemClipKey(item);
		if (!key) return;
		const clip = sharedClips[key];
		if (!clip) return;
		try {
			const res = await fetch(`/api/clips/${clip.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ isPublic })
			});
			if (!res.ok) return;
			sharedClips = { ...sharedClips, [key]: { ...clip, isPublic } };
		} catch {
			// ignore network errors
		}
	}

	async function handleShareBookmark(item: EnrichedBookmark) {
		if (item.broadcastId || !item.chapter || sharingBookmarkId) return;
		if (!canShareClip) {
			shareNeedsSub = true;
			shareErrorText = 'Создание ссылки на аудиофрагмент доступно слушателям с активной подпиской.';
			shareErrorModalOpen = true;
			return;
		}

		const existing = sharedClipFor(item);
		sharingBookmarkId = item.id;
		try {
			if (existing) {
				if (!existing.isPublic) await setClipVisibility(item, true);
				await copySharedLink(existing.id, item);
				return;
			}
			const res = await shareBookmarkClip({
				chapterId: item.chapter.id,
				versionId: item.versionId ?? 'default',
				startSeconds: item.timestampSeconds,
				endSeconds: item.endTimestampSeconds ?? null,
				durationSeconds: item.version?.durationSeconds || item.chapter.durationSeconds,
				note: item.note ?? null
			});
			if (!res.ok) {
				shareNeedsSub = Boolean(res.needsSubscription);
				shareErrorText = res.error;
				shareErrorModalOpen = true;
				return;
			}
			const key = itemClipKey(item);
			if (key) sharedClips = { ...sharedClips, [key]: { id: res.id, isPublic: true } };
			await copySharedLink(res.id, item);
		} finally {
			sharingBookmarkId = null;
		}
	}

	onMount(() => {
		void loadSharedClips();
	});

	let searchQuery = $state('');
	let bookFilter = $state('all');
	let kindFilter = $state<'all' | 'chapters' | 'broadcasts' | 'clips' | 'notes'>('all');
	let sortBy = $state<'new' | 'old' | 'chapter'>('new');

	const bookOptions = $derived.by(() => {
		const map = new SvelteMap<string, string>();
		for (const item of bookmarksQuery.data) {
			if (item.book?.id && item.book.title) {
				map.set(item.book.id, item.book.title);
			}
		}
		return [...map.entries()]
			.map(([id, title]) => ({ id, title }))
			.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
	});

	const hasActiveFilters = $derived(
		searchQuery.trim() !== '' || bookFilter !== 'all' || kindFilter !== 'all' || sortBy !== 'new'
	);

	function resetFilters() {
		searchQuery = '';
		bookFilter = 'all';
		kindFilter = 'all';
		sortBy = 'new';
		currentPage = 1;
	}

	const filteredBookmarks = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		const list = bookmarksQuery.data.filter((item) => {
			if (bookFilter !== 'all' && item.book?.id !== bookFilter) return false;
			if (kindFilter === 'chapters' && item.broadcastId) return false;
			if (kindFilter === 'broadcasts' && !item.broadcastId) return false;
			if (
				kindFilter === 'clips' &&
				!(item.endTimestampSeconds != null && item.endTimestampSeconds > item.timestampSeconds)
			) {
				return false;
			}
			if (kindFilter === 'notes' && !item.note?.trim()) return false;
			if (!query) return true;
			return [
				item.note,
				item.chapter?.title,
				item.volume?.title,
				item.book?.title,
				item.broadcastTitle,
				item.broadcastBookTitle,
				item.broadcastVolumeTitle
			]
				.filter(Boolean)
				.some((value) => String(value).toLowerCase().includes(query));
		});

		return [...list].sort((a, b) => {
			if (sortBy === 'old') return (a.createdAt || 0) - (b.createdAt || 0);
			if (sortBy === 'chapter') {
				const bookCmp = (a.book?.title ?? '').localeCompare(b.book?.title ?? '', 'ru');
				if (bookCmp !== 0) return bookCmp;
				const volCmp = (a.volume?.sortOrder ?? 0) - (b.volume?.sortOrder ?? 0);
				if (volCmp !== 0) return volCmp;
				const chCmp = (a.chapter?.chapterNumber ?? 0) - (b.chapter?.chapterNumber ?? 0);
				if (chCmp !== 0) return chCmp;
				return a.timestampSeconds - b.timestampSeconds;
			}
			return (b.createdAt || 0) - (a.createdAt || 0);
		});
	});

	let currentPage = $state(1);
	let pageSize = $state(10);
	const totalPages = $derived(Math.max(1, Math.ceil(filteredBookmarks.length / pageSize)));
	$effect(() => {
		void [searchQuery, bookFilter, kindFilter, sortBy];
		currentPage = 1;
	});
	$effect(() => {
		if (currentPage > totalPages) currentPage = totalPages;
	});

	const paginatedBookmarks = $derived(
		filteredBookmarks.slice((currentPage - 1) * pageSize, currentPage * pageSize)
	);

	function formatDate(timestamp: number): string {
		if (!timestamp) return '';
		return new Date(timestamp).toLocaleDateString('ru-RU', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}

	async function handlePlayBookmark(item: EnrichedBookmark) {
		if (item.broadcastHref) {
			await goto(item.broadcastHref + '?t=' + encodeURIComponent(String(item.timestampSeconds)));
			return;
		}
		if (!item.chapter) return;
		const versionId = item.versionId ?? 'default';
		const currentVersion =
			typeof audioStore.currentTrack?.versionId === 'string'
				? audioStore.currentTrack.versionId
				: 'default';
		if (
			audioStore.currentTrack?.id === item.chapterId &&
			!audioStore.currentTrack.broadcastId &&
			currentVersion === versionId
		) {
			audioStore.setClipRange(item.timestampSeconds, item.endTimestampSeconds);
			audioStore.seek(item.timestampSeconds);
			if (!audioStore.isPlaying) audioStore.play();
			return;
		}

		if (versionId !== 'default') {
			let version = item.version;
			if (!version && item.book?.id) {
				await syncService.syncBookDetails(item.book.id);
				version = await db.chapterAudioVersions
					.where({ chapterId: item.chapterId, versionId })
					.first();
			}
			if (!version) return;
			const hasClip =
				item.endTimestampSeconds != null && item.endTimestampSeconds > item.timestampSeconds;
			audioStore.setQueueAndPlay(
				[
					{
						id: item.chapter.id,
						title: version.title,
						url: version.audioUrl,
						duration: version.durationSeconds,
						versionId,
						album: item.volume?.title || formatVolumeLabel(item.volume),
						artist: item.book?.title || 'Hedgehog',
						artwork: item.volume?.coverUrl || item.book?.coverUrl,
						blurhash: item.volume?.blurhash || item.book?.blurhash,
						bookId: item.book?.id,
						volumeId: item.volume?.id,
						startTime: item.timestampSeconds,
						clipStart: hasClip ? item.timestampSeconds : null,
						clipEnd: hasClip ? item.endTimestampSeconds : null
					}
				],
				0
			);
			return;
		}

		const volumeId = item.chapter.volumeId;
		const allChapters = await db.chapters
			.where('volumeId')
			.equals(volumeId)
			.sortBy('chapterNumber');

		const tracks: Track[] = allChapters.map((ch) => ({
			id: ch.id,
			title: ch.title,
			url: ch.audioUrl,
			duration: ch.durationSeconds,
			versionId: 'default',
			album: item.volume?.title || formatVolumeLabel(item.volume) || 'Без названия',
			artist: item.book?.title || 'Hedgehog',
			artwork: item.volume?.coverUrl || item.book?.coverUrl,
			blurhash: item.volume?.blurhash || item.book?.blurhash,
			bookId: item.book?.id,
			volumeId: item.volume?.id
		}));

		const startIndex = tracks.findIndex((t) => t.id === item.chapterId);
		if (startIndex !== -1) {
			const hasClip =
				item.endTimestampSeconds != null && item.endTimestampSeconds > item.timestampSeconds;
			tracks[startIndex] = {
				...tracks[startIndex],
				startTime: item.timestampSeconds,
				clipStart: hasClip ? item.timestampSeconds : null,
				clipEnd: hasClip ? item.endTimestampSeconds : null
			};
			audioStore.setQueueAndPlay(tracks, startIndex);
		}
	}

	function openEditModal(item: EnrichedBookmark) {
		bookmarkToEdit = item;
		editTarget = {
			title: item.broadcastTitle ?? item.version?.title ?? item.chapter?.title ?? 'Глава',
			subtitle: item.volume?.title ?? item.broadcastVolumeTitle ?? null,
			audioUrl: item.version?.audioUrl || item.chapter?.audioUrl || null,
			durationSeconds: item.version?.durationSeconds || item.chapter?.durationSeconds || 300,
			initialStart: item.timestampSeconds,
			initialEnd: item.endTimestampSeconds ?? null,
			initialNote: item.note ?? ''
		};
		isEditModalOpen = true;
	}

	async function saveEdit(payload: BookmarkSavePayload) {
		if (!bookmarkToEdit || isSavingEdit) return;
		isSavingEdit = true;
		try {
			const edited = bookmarkToEdit;
			const previousClip = sharedClipFor(edited);
			const previousKey = itemClipKey(edited);
			await bookmarkService.updateBookmark(edited.id, {
				timestampSeconds: payload.timestampSeconds,
				endTimestampSeconds: payload.endTimestampSeconds,
				note: payload.note
			});

			// Keep an already shared link in sync with the edited bookmark.
			if (previousClip && edited.chapter) {
				const range = resolveClipRangeForBookmark({
					timestampSeconds: payload.timestampSeconds,
					endTimestampSeconds: payload.endTimestampSeconds,
					durationSeconds: edited.version?.durationSeconds ?? edited.chapter.durationSeconds ?? null
				});
				try {
					const res = await fetch(`/api/clips/${previousClip.id}`, {
						method: 'PATCH',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							startSeconds: range.startSeconds,
							endSeconds: range.endSeconds,
							note: payload.note
						})
					});
					if (res.ok) {
						const updated = (await res.json().catch(() => null)) as {
							startSeconds?: number;
							endSeconds?: number;
							isPublic?: boolean;
						} | null;
						const nextKey = clipKey(
							edited.chapter.id,
							edited.versionId,
							updated?.startSeconds ?? range.startSeconds,
							updated?.endSeconds ?? range.endSeconds
						);
						const map = { ...sharedClips };
						if (previousKey) delete map[previousKey];
						map[nextKey] = {
							id: previousClip.id,
							isPublic: updated?.isPublic ?? previousClip.isPublic
						};
						sharedClips = map;
					} else if (res.status === 409) {
						const errorPayload = (await res.json().catch(() => null)) as {
							error?: string;
						} | null;
						shareNeedsSub = false;
						shareErrorText = errorPayload?.error ?? 'Не удалось обновить публичную ссылку';
						shareErrorModalOpen = true;
					}
				} catch {
					// Sharing update is best-effort; the bookmark itself is already saved.
				}
			}

			isEditModalOpen = false;
			bookmarkToEdit = null;
			editTarget = null;
		} finally {
			isSavingEdit = false;
		}
	}

	function openDeleteModal(item: EnrichedBookmark) {
		bookmarkToDelete = item;
		isDeleteModalOpen = true;
	}

	async function confirmDelete() {
		if (!bookmarkToDelete) return;
		const deleted = bookmarkToDelete;
		const clip = sharedClipFor(deleted);
		const key = itemClipKey(deleted);
		await bookmarkService.deleteBookmark(deleted.id);

		// Deleting the bookmark also removes its public shared link.
		if (clip) {
			try {
				await fetch(`/api/clips/${clip.id}`, { method: 'DELETE' });
				if (key) {
					const map = { ...sharedClips };
					delete map[key];
					sharedClips = map;
				}
			} catch {
				// Best-effort: the bookmark is already deleted locally.
			}
		}

		isDeleteModalOpen = false;
		bookmarkToDelete = null;
	}

	function chapterHref(item: EnrichedBookmark): string {
		if (item.broadcastHref) return item.broadcastHref;
		if (!item.book || !item.volume || !item.chapter) return '#';
		return (
			resolve(`/books/${item.book.id}/${item.volume.id}`) +
			`?chapter=${encodeURIComponent(item.chapter.id)}&version=${encodeURIComponent(item.versionId ?? 'default')}`
		);
	}

	function volumeHref(item: EnrichedBookmark): string {
		return item.book && item.volume ? resolve(`/books/${item.book.id}/${item.volume.id}`) : '#';
	}

	function bookHref(item: EnrichedBookmark): string {
		return item.book ? resolve(`/books/${item.book.id}`) + '#volumes' : '#';
	}
</script>

<svelte:head>
	<title>{strings.bookmarks.title} | Hedgehog X</title>
	<meta name="description" content="Сохранённые фрагменты и заметки к прослушанным аудиокнигам." />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<div class="mb-8 flex flex-col gap-2">
		<div class="flex items-center gap-3">
			<div
				class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm"
			>
				<Bookmark class="h-5 w-5" />
			</div>
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
					{strings.bookmarks.title}
				</h1>
				<p class="text-xs text-muted-foreground sm:text-sm">
					{strings.bookmarks.subtitle}
				</p>
			</div>
		</div>
	</div>

	{#if bookmarksQuery.isLoading}
		<div class="space-y-4">
			{#each Array.from({ length: 3 }, (_, k) => k) as idx (idx)}
				<div class="h-28 w-full animate-pulse rounded-2xl bg-muted/40"></div>
			{/each}
		</div>
	{:else if bookmarksQuery.data.length === 0}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center backdrop-blur-xs"
		>
			<div
				class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
			>
				<Bookmark class="h-8 w-8" />
			</div>
			<h2 class="text-lg font-semibold text-foreground">{strings.bookmarks.emptyTitle}</h2>
			<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
				{strings.bookmarks.emptyDescription}
			</p>
			<Button href={resolve('/books')} class="mt-6 gap-2">
				<BookOpen class="h-4 w-4" />
				<span>{strings.nav.catalog}</span>
			</Button>
		</div>
	{:else}
		<!-- Search, filter & sort bar -->
		<div class="mb-6 space-y-2.5 rounded-2xl border border-border/60 bg-card/60 p-4">
			<div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
				<label class="space-y-1">
					<span class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>Поиск</span
					>
					<div class="relative">
						<Search
							class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
						/>
						<input
							bind:value={searchQuery}
							placeholder="Заметка, глава, книга…"
							class="h-9 w-full rounded-md border border-input bg-background pr-2.5 pl-8 text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
						/>
					</div>
				</label>
				<label class="space-y-1">
					<span class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>Книга</span
					>
					<select
						bind:value={bookFilter}
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
					>
						<option value="all">Все книги</option>
						{#each bookOptions as option (option.id)}
							<option value={option.id}>{option.title}</option>
						{/each}
					</select>
				</label>
				<label class="space-y-1">
					<span class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>Тип</span
					>
					<select
						bind:value={kindFilter}
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
					>
						<option value="all">Все закладки</option>
						<option value="chapters">Только главы</option>
						<option value="broadcasts">Трансляции / Replay</option>
						<option value="clips">С интервалом (фрагменты)</option>
						<option value="notes">С текстовой заметкой</option>
					</select>
				</label>
				<label class="space-y-1">
					<span class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>Сортировка</span
					>
					<select
						bind:value={sortBy}
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
					>
						<option value="new">Сначала новые</option>
						<option value="old">Сначала старые</option>
						<option value="chapter">По главам и таймкоду</option>
					</select>
				</label>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
				<span>Найдено: {filteredBookmarks.length} из {bookmarksQuery.data.length}</span>
				{#if hasActiveFilters}
					<button
						type="button"
						class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
						onclick={resetFilters}
					>
						<X class="h-3.5 w-3.5" />
						Сбросить фильтры
					</button>
				{/if}
			</div>
		</div>

		{#if filteredBookmarks.length === 0}
			<div
				class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-10 text-center"
			>
				<p class="text-sm font-semibold text-foreground">По выбранным фильтрам закладок нет</p>
				<Button variant="outline" size="sm" class="mt-4" onclick={resetFilters}>
					Сбросить фильтры
				</Button>
			</div>
		{:else}
			<div class="grid gap-3.5">
				{#each paginatedBookmarks as item, i (item.id)}
					{@const shared = sharedClipFor(item)}
					<Card.Root
						class="group overflow-hidden border-border/60 bg-card/60 transition-all duration-200 hover:border-border hover:shadow-md"
					>
						<div class="flex flex-col gap-3.5 p-4 sm:flex-row sm:items-center sm:justify-between">
							<!-- Book & Chapter info -->
							<div class="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
								{#if item.broadcastCoverUrl || item.volume?.coverUrl || item.book?.coverUrl}
									<a href={chapterHref(item)} aria-label="Перейти к главе" class="shrink-0">
										<BlurhashImage
											src={item.broadcastCoverUrl || item.volume?.coverUrl || item.book?.coverUrl}
											blurhash={item.volume?.blurhash || item.book?.blurhash}
											alt={item.volume?.title || item.chapter?.title || 'Cover'}
											width={56}
											height={96}
											loading={i < 2 ? 'eager' : 'lazy'}
											class="aspect-[7/10] w-14 rounded-lg shadow-sm sm:w-16"
										/>
									</a>
								{:else}
									<div
										class="flex aspect-[7/10] w-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:w-16"
									>
										<BookOpen class="h-6 w-6" />
									</div>
								{/if}

								<div class="min-w-0 flex-1 space-y-1">
									<div class="flex flex-wrap items-center gap-2">
										<span
											class="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary"
										>
											<Clock class="h-3 w-3" />
											<span>
												{formatDuration(item.timestampSeconds)}
												{#if item.endTimestampSeconds}
													– {formatDuration(item.endTimestampSeconds)}
												{/if}
											</span>
										</span>
										{#if item.broadcastId}<span
												class="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-0.5 text-xs font-semibold text-violet-500"
												>{item.broadcastLive ? 'Трансляция' : 'Replay'}</span
											>{:else}<span
												class="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
												>Глава</span
											>{/if}
										{#if item.createdAt}
											<span class="text-xxs text-muted-foreground/70">
												{formatDate(item.createdAt)}
											</span>
										{/if}
										{#if (item.versionId ?? 'default') !== 'default' || item.hasMultipleVersions}
											<span
												class="text-xxs inline-flex items-center rounded-md border px-2 py-0.5 font-semibold {item.versionId ===
													'default' || !item.versionId
													? 'border-primary/30 bg-primary/10 text-primary'
													: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'}"
												>{item.versionId === 'default' || !item.versionId
													? 'Новая версия'
													: 'Старая версия'}</span
											>{/if}
										{#if shared}
											<span
												class="text-xxs inline-flex items-center rounded-md border px-2 py-0.5 font-semibold {shared.isPublic
													? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
													: 'border-border bg-muted text-muted-foreground'}"
												>{shared.isPublic ? 'Ссылка активна' : 'Ссылка скрыта'}</span
											>
										{/if}
									</div>

									<h3 class="truncate text-base font-semibold text-foreground">
										<a href={chapterHref(item)} class="hover:underline">
											{item.broadcastTitle ?? item.chapter?.title ?? strings.player.chapterFallback}
										</a>
									</h3>

									<p class="truncate text-xs text-muted-foreground">
										{#if item.broadcastId}<span
												>{item.broadcastBookTitle ??
													item.book?.title ??
													'HEDGEHOG.INC'}{#if item.broadcastVolumeTitle}
													· {item.broadcastVolumeTitle}{/if}</span
											>{:else if item.book?.title}<a
												href={bookHref(item)}
												class="hover:text-foreground hover:underline">{item.book.title}</a
											>{#if item.volume?.title}<span> &bull; </span><a
													href={volumeHref(item)}
													class="hover:text-foreground hover:underline">{item.volume.title}</a
												>{/if}{:else if item.volume?.title}<a
												href={volumeHref(item)}
												class="hover:text-foreground hover:underline">{item.volume.title}</a
											>{/if}
									</p>

									{#if item.note}
										<div
											class="mt-1.5 flex w-fit max-w-full items-start gap-1.5 rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs text-foreground/90"
										>
											<Quote class="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
											<span class="break-words whitespace-pre-wrap italic">{item.note}</span>
										</div>
									{/if}
								</div>
							</div>

							<!-- Actions -->
							<div class="flex items-center justify-end gap-2 pt-2 sm:pt-0">
								<Button
									size="sm"
									class="gap-1.5 rounded-xl font-medium"
									onclick={() => handlePlayBookmark(item)}
								>
									<Play class="h-3.5 w-3.5 fill-current" />
									<span>{strings.bookmarks.jumpToBookmark}</span>
								</Button>
								{#if !item.broadcastId && item.chapter}
									<Button
										variant="ghost"
										size="icon"
										class="h-9 w-9 rounded-xl transition-colors {copiedBookmarkId === item.id
											? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
											: shared?.isPublic
												? 'text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400'
												: 'text-muted-foreground hover:bg-primary/10 hover:text-primary'}"
										onclick={() => handleShareBookmark(item)}
										disabled={sharingBookmarkId === item.id}
										title={copiedBookmarkId === item.id
											? 'Ссылка скопирована!'
											: shared?.isPublic
												? 'Скопировать ссылку на закладку'
												: shared
													? 'Сделать ссылку активной и скопировать'
													: 'Поделиться закладкой'}
										aria-label="Поделиться закладкой"
									>
										{#if sharingBookmarkId === item.id}
											<Loader2 class="h-4 w-4 animate-spin" />
										{:else if copiedBookmarkId === item.id}
											<Check class="h-4 w-4" />
										{:else}
											<Share2 class="h-4 w-4" />
										{/if}
									</Button>
									{#if shared}
										<Button
											variant="ghost"
											size="icon"
											class="h-9 w-9 rounded-xl text-muted-foreground hover:bg-muted"
											onclick={() => setClipVisibility(item, !shared.isPublic)}
											title={shared.isPublic ? 'Скрыть ссылку' : 'Сделать ссылку активной'}
											aria-label={shared.isPublic ? 'Скрыть ссылку' : 'Сделать ссылку активной'}
										>
											{#if shared.isPublic}
												<EyeOff class="h-4 w-4" />
											{:else}
												<Eye class="h-4 w-4" />
											{/if}
										</Button>
									{/if}
								{/if}
								<Button
									variant="ghost"
									size="icon"
									class="h-9 w-9 rounded-xl text-muted-foreground hover:bg-muted"
									onclick={() => openEditModal(item)}
									title="Редактировать закладку"
									aria-label="Редактировать закладку"
								>
									<Pencil class="h-4 w-4" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									class="h-9 w-9 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
									onclick={() => openDeleteModal(item)}
									title={strings.bookmarks.deleteBookmark}
								>
									<Trash2 class="h-4 w-4" />
								</Button>
							</div>
						</div>
					</Card.Root>
				{/each}
			</div>

			{#if filteredBookmarks.length > 0}
				<PaginationBar totalItems={filteredBookmarks.length} bind:currentPage bind:pageSize />
			{/if}
		{/if}
	{/if}
</div>

<!-- Edit Bookmark Dialog with visual timeline -->
<BookmarkEditorModal
	bind:open={isEditModalOpen}
	mode="edit"
	target={editTarget}
	saving={isSavingEdit}
	onSave={saveEdit}
	onClose={() => {
		bookmarkToEdit = null;
		editTarget = null;
	}}
/>

<!-- Delete Bookmark Confirm Dialog -->
<ConfirmModal
	bind:open={isDeleteModalOpen}
	title={strings.bookmarks.deleteConfirmTitle}
	description={strings.bookmarks.deleteConfirmDescription}
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	destructive
	onConfirm={confirmDelete}
	onCancel={() => (isDeleteModalOpen = false)}
/>

<BaseModal
	bind:open={shareErrorModalOpen}
	title={shareNeedsSub ? 'Функция по подписке' : 'Не удалось поделиться'}
	description={shareErrorText}
	widthClass="sm:max-w-sm"
>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (shareErrorModalOpen = false)}>Закрыть</Button>
		{#if shareNeedsSub}
			<Button href={resolve('/subscription')} class="gap-1.5">
				<Crown class="h-4 w-4" />
				<span>Оформить подписку</span>
			</Button>
		{/if}
	{/snippet}
</BaseModal>
