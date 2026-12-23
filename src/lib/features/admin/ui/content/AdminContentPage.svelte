<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { deserialize, enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { page } from '$app/state';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { AdminContentPageData } from '$lib/server/admin-content-page';
	import BookDialog from '$lib/features/admin/ui/content/BookDialog.svelte';
	import ChapterDialog from '$lib/features/admin/ui/content/ChapterDialog.svelte';
	import DriveImportDialog from '$lib/features/admin/ui/content/DriveImportDialog.svelte';
	import IllustrationDialog from '$lib/features/admin/ui/content/IllustrationDialog.svelte';
	import ChapterTimelineStudio from '$lib/features/admin/ui/content/ChapterTimelineStudio.svelte';

	let illustrationSubTab = $state<'gallery' | 'timeline'>('gallery');
	import MediaLightbox from '$lib/features/admin/ui/content/MediaLightbox.svelte';
	import VolumeCreateDialog from '$lib/features/admin/ui/content/VolumeCreateDialog.svelte';
	import VolumeForm from '$lib/features/admin/ui/content/VolumeForm.svelte';
	import ConfirmDeleteForm from '$lib/features/admin/ui/ConfirmDeleteForm.svelte';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { pluralRu } from '$lib/shared/lib/utils';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import type { SiteMirror } from '$lib/shared/types';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/shared/ui/table';
	import { PaginationBar, buildPaginationHref } from '$lib/shared/ui/pagination';
	import { cn } from '$lib/shared/lib/utils';
	import { configureMediaProxy, configureMirrors, resolveMediaUrl } from '$lib/shared/lib/utils';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { audioStore } from '$lib/features/audio-player';
	import {
		Archive,
		ArrowDown,
		ArrowUp,
		BookOpen,
		ChevronRight,
		Disc3,
		ExternalLink,
		FolderOpen,
		GripVertical,
		Image as ImageIcon,
		ImagePlus,
		Layers,
		Loader2,
		MessageSquare,
		Pencil,
		Play,
		Plus,
		Search,
		Server,
		Trash2,
		Upload,
		X
	} from '@lucide/svelte';
	import type {
		AdminArchiveTrack,
		AdminBook,
		AdminChapter,
		AdminIllustration,
		ContentIntent,
		ContentTab
	} from '$lib/features/admin/ui/content/types';

	let { data }: { data: AdminContentPageData } = $props();

	const MB = 1024 * 1024;
	let imageMaxMb = $state(Math.round(untrack(() => data.uploadSettings.imageMaxBytes) / MB));
	let audioMaxMb = $state(Math.round(untrack(() => data.uploadSettings.audioMaxBytes) / MB));
	let videoMaxMb = $state(Math.round(untrack(() => data.uploadSettings.videoMaxBytes) / MB));
	let documentMaxMb = $state(Math.round(untrack(() => data.uploadSettings.documentMaxBytes) / MB));
	let completionAudioEnabled = $state(untrack(() => data.completionAudio.enabled));
	let completionAudioUrl = $state(untrack(() => data.completionAudio.url));
	let mediaPickerOpen = $state(false);
	// <details> keeps its open state only in the DOM; a settings save re-renders
	// the page and used to collapse the whole "Медиа и загрузки" block. The state
	// is mirrored to sessionStorage so it also survives a full remount.
	const MEDIA_SECTION_KEY = 'hedgehog:admin-content-media-open';
	let mediaSectionOpen = $state(false);
	let mediaSectionRestored = false;
	onMount(() => {
		try {
			mediaSectionOpen = sessionStorage.getItem(MEDIA_SECTION_KEY) === '1';
		} catch {
			// Storage can be unavailable.
		}
		mediaSectionRestored = true;
	});
	$effect(() => {
		if (!mediaSectionRestored || typeof sessionStorage === 'undefined') return;
		try {
			sessionStorage.setItem(MEDIA_SECTION_KEY, mediaSectionOpen ? '1' : '0');
		} catch {
			// Storage can be unavailable.
		}
	});
	let mediaProxyEnabled = $state(untrack(() => data.mediaSettings.mediaProxyEnabled));
	let mirrors = $state<SiteMirror[]>(untrack(() => structuredClone(data.mirrors)));
	let mirrorsForm = $state<HTMLFormElement | null>(null);

	// Visibility switches save on change. Text/url edits still use the explicit
	// "Сохранить зеркала" button so a half-typed host is never persisted.
	async function autosaveMirrorSwitches() {
		await tick();
		mirrorsForm?.requestSubmit();
	}

	function addMirror() {
		mirrors = [
			...mirrors,
			{
				id: crypto.randomUUID(),
				label: '',
				host: '',
				description: '',
				enabled: true,
				autoRole: 'none'
			}
		];
	}

	function removeMirror(id: string) {
		mirrors = mirrors.filter((mirror) => mirror.id !== id);
	}

	function handleMediaSelect(file: { url: string }) {
		completionAudioUrl = file.url;
		mediaPickerOpen = false;
	}

	let bookDialog = $state<{ book: AdminBook | null } | null>(null);
	let volumeDialogOpen = $state(false);
	let chapterDialogId = $state<string | 'new' | null>(null);
	let driveImportOpen = $state(false);
	let illustrationDialog = $state<{ illustration: AdminIllustration | null } | null>(null);
	let illustrationBulkPickerOpen = $state(false);
	let illustrationBulkSaving = $state(false);
	let reorderForm = $state<HTMLFormElement | null>(null);
	let pendingBookOrder = $state('');
	let draggedBookId = $state<string | null>(null);
	const VOLUME_SORTS = ['number', 'title', 'updated', 'chapters'] as const;
	const CHAPTER_SORTS = ['number', 'title', 'duration', 'updated'] as const;
	function queryChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
		const value = page.url.searchParams.get(key);
		return allowed.includes(value as T) ? (value as T) : fallback;
	}
	// Sort state is read from the URL, so browser back/forward and reloads always
	// match the server query that ordered and paginated the rows.
	const volumeSort = $derived(queryChoice('vsort', VOLUME_SORTS, 'number'));
	const volumeDirection = $derived(queryChoice('vdir', ['asc', 'desc'] as const, 'asc'));
	const chapterSort = $derived(queryChoice('csort', CHAPTER_SORTS, 'number'));
	const chapterDirection = $derived(queryChoice('cdir', ['asc', 'desc'] as const, 'asc'));
	// Writable derived: typing updates the input immediately (debounced before the
	// URL update), while back/forward or reload re-syncs it from page.url.
	let searchValue = $derived(data.q ?? '');
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	let mediaOpen = $state(false);
	let mediaSrc = $state<string | null>(null);
	let mediaTitle = $state<string>(adminStrings.mediaLightboxTitle);
	let mediaKind = $state<'image' | 'video'>('image');
	let bookScroller = $state<HTMLDivElement | null>(null);
	let volumeScroller = $state<HTMLDivElement | null>(null);

	function openMedia(
		src: string | null | undefined,
		title: string,
		kind: 'image' | 'video' = 'image'
	) {
		if (!src) return;
		mediaSrc = src;
		mediaTitle = title;
		mediaKind = kind;
		mediaOpen = true;
	}

	const volumeSortOptions = [
		{ value: 'number', label: adminStrings.contentSortByNumber },
		{ value: 'title', label: adminStrings.contentSortByTitle },
		{ value: 'updated', label: adminStrings.contentSortByUpdated },
		{ value: 'chapters', label: adminStrings.contentSortByChapters }
	] as const;
	const chapterSortOptions = [
		{ value: 'number', label: adminStrings.contentSortByNumber },
		{ value: 'title', label: adminStrings.contentSortByTitle },
		{ value: 'duration', label: adminStrings.contentSortByDuration },
		{ value: 'updated', label: adminStrings.contentSortByUpdated }
	] as const;
	function updateSortQuery(values: Record<string, string | null>): void {
		const url = new URL(page.url);
		for (const [key, value] of Object.entries(values)) {
			if (value === null || value === '') url.searchParams.delete(key);
			else url.searchParams.set(key, value);
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/content') + url.search + url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}

	function goToContentPage(param: 'cpage' | 'ipage', nextPage: number): void {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(buildPaginationHref(resolve('/admin/content'), page.url, nextPage, param), {
			noScroll: true,
			keepFocus: true
		});
	}

	const selectedBook = $derived(data.selectedBook);
	const selectedVolume = $derived(data.selectedVolume);

	function scrollSelectedIntoView(
		container: HTMLDivElement | null,
		attribute: 'data-book-id' | 'data-volume-id',
		id: string | undefined
	) {
		if (!container || !id) return;
		requestAnimationFrame(() => {
			const target = container.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`);
			if (!target) return;
			// Scroll the strip itself: scrollIntoView also drags the page, which is
			// what threw the admin to another section after every autosave.
			const containerRect = container.getBoundingClientRect();
			const targetRect = target.getBoundingClientRect();
			const left =
				container.scrollLeft +
				(targetRect.left - containerRect.left) -
				(containerRect.width - targetRect.width) / 2;
			container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
		});
	}

	$effect(() => {
		// Depend on the id, not the object: invalidateAll returns new objects and
		// used to re-run this scroll on every autosave.
		const bookId = selectedBook?.id;
		scrollSelectedIntoView(bookScroller, 'data-book-id', bookId);
	});

	$effect(() => {
		const volumeId = selectedVolume?.id;
		scrollSelectedIntoView(volumeScroller, 'data-volume-id', volumeId);
	});
	const activeTab = $derived(data.tab);
	const tracksByChapter = $derived.by(() => {
		const map: Record<string, AdminArchiveTrack[]> = Object.create(null);
		for (const track of data.tracks) {
			const list = map[track.chapterId];
			if (list) list.push(track);
			else map[track.chapterId] = [track];
		}
		return map;
	});
	const totalDuration = $derived(data.totalDuration);
	const chapterDialogChapter = $derived(
		chapterDialogId && chapterDialogId !== 'new'
			? (data.chapters.find((chapter) => chapter.id === chapterDialogId) ?? null)
			: null
	);
	const nextIllustrationSort = $derived(data.nextIllustrationSort);
	interface IllustrationTimingInfo {
		chapterNumber: number;
		chapterTitle: string;
		showAtSeconds: number;
	}
	const illustrationTimingsById = $derived.by(() => {
		const chaptersById = new SvelteMap(data.chapterOptions.map((chapter) => [chapter.id, chapter]));
		const map = new SvelteMap<string, IllustrationTimingInfo>();
		for (const timing of data.chapterIllustrationTimings) {
			const chapter = chaptersById.get(timing.chapterId);
			if (!chapter) continue;
			const current = map.get(timing.illustrationId);
			const next = {
				chapterNumber: chapter.chapterNumber,
				chapterTitle: chapter.title,
				showAtSeconds: timing.showAtSeconds
			};
			if (
				!current ||
				next.chapterNumber < current.chapterNumber ||
				(next.chapterNumber === current.chapterNumber && next.showAtSeconds < current.showAtSeconds)
			) {
				map.set(timing.illustrationId, next);
			}
		}
		return map;
	});
	const orderedIllustrations = $derived.by(() => {
		const timed: AdminIllustration[] = [];
		const manual: AdminIllustration[] = [];
		for (const illustration of data.illustrations) {
			(illustrationTimingsById.has(illustration.id) ? timed : manual).push(illustration);
		}
		timed.sort((a, b) => {
			const left = illustrationTimingsById.get(a.id);
			const right = illustrationTimingsById.get(b.id);
			if (!left || !right) return 0;
			return (
				left.chapterNumber - right.chapterNumber ||
				left.showAtSeconds - right.showAtSeconds ||
				a.sortOrder - b.sortOrder
			);
		});
		manual.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
		return [...timed, ...manual];
	});
	const draggableIllustrations = $derived(
		orderedIllustrations.filter((illustration) => !illustrationTimingsById.has(illustration.id))
	);
	let illustrationDragId = $state<string | null>(null);
	let illustrationDropIndex = $state<number | null>(null);
	let illustrationOrder = $state('[]');
	let illustrationReorderForm = $state<HTMLFormElement | null>(null);
	let illustrationGrid = $state<HTMLDivElement | null>(null);
	const ILLUSTRATION_UPLOAD_LIMIT = 80;
	let illustrationFileDragActive = $state(false);
	let illustrationFileDragDepth = 0;

	function startIllustrationDrag(event: DragEvent, illustration: AdminIllustration) {
		if (illustrationTimingsById.has(illustration.id)) return;
		illustrationDragId = illustration.id;
		illustrationDropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', illustration.id);
		}
	}

	function endIllustrationDrag() {
		illustrationDragId = null;
		illustrationDropIndex = null;
	}

	/**
	 * Index in the movable list where the card would land, based on the pointer
	 * position. Works for any distance: a card can be dropped onto any other
	 * card, into the gaps between cards, or over a fixed (timed) card.
	 */
	function illustrationDropIndexAt(clientX: number, clientY: number): number {
		const ids = draggableIllustrations.map((illustration) => illustration.id);
		const cards = illustrationGrid
			? [
					...illustrationGrid.querySelectorAll<HTMLElement>(
						'[data-illustration-id][data-movable="true"]'
					)
				]
			: [];
		if (cards.length === 0) return 0;

		const hit = document
			.elementFromPoint(clientX, clientY)
			?.closest<HTMLElement>('[data-illustration-id][data-movable="true"]');
		if (hit && illustrationGrid?.contains(hit)) {
			const index = ids.indexOf(hit.dataset.illustrationId ?? '');
			if (index !== -1) {
				const rect = hit.getBoundingClientRect();
				return clientX > rect.left + rect.width / 2 ? index + 1 : index;
			}
		}

		let closestIndex = ids.length;
		let closestDistance = Number.POSITIVE_INFINITY;
		let closestAfter = false;
		for (const [position, card] of cards.entries()) {
			const rect = card.getBoundingClientRect();
			const dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
			const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
			const distance = Math.hypot(dx, dy);
			if (distance < closestDistance) {
				closestDistance = distance;
				closestIndex = position;
				closestAfter = clientX > rect.left + rect.width / 2;
			}
		}
		return closestAfter ? closestIndex + 1 : closestIndex;
	}

	function handleIllustrationDragOver(event: DragEvent) {
		if (!illustrationDragId || isIllustrationFileDrag(event)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		illustrationDropIndex = illustrationDropIndexAt(event.clientX, event.clientY);
	}

	async function submitIllustrationOrder(ids: string[]) {
		illustrationOrder = JSON.stringify(ids);
		await tick();
		illustrationReorderForm?.requestSubmit();
	}

	async function handleIllustrationDrop(event: DragEvent) {
		if (isIllustrationFileDrag(event)) return;
		event.preventDefault();
		const sourceId = illustrationDragId;
		const insertAt = illustrationDropIndexAt(event.clientX, event.clientY);
		endIllustrationDrag();
		if (!sourceId) return;
		const ids = draggableIllustrations.map((illustration) => illustration.id);
		const from = ids.indexOf(sourceId);
		if (from === -1) return;
		ids.splice(from, 1);
		const target = Math.max(0, Math.min(ids.length, from < insertAt ? insertAt - 1 : insertAt));
		ids.splice(target, 0, sourceId);
		await submitIllustrationOrder(ids);
	}

	function isIllustrationFileDrag(event: DragEvent): boolean {
		const dataTransfer = event.dataTransfer;
		if (!dataTransfer) return false;
		const types = Array.from(dataTransfer.types);
		return (
			types.includes('Files') ||
			types.includes('application/x-moz-file') ||
			dataTransfer.files.length > 0
		);
	}

	function resetIllustrationFileDrag() {
		illustrationFileDragDepth = 0;
		illustrationFileDragActive = false;
	}

	function handleIllustrationFileDragEnter(event: DragEvent) {
		if (!isIllustrationFileDrag(event) || !data.selectedVolume) return;
		event.preventDefault();
		illustrationFileDragDepth += 1;
		illustrationFileDragActive = true;
	}

	function handleIllustrationFileDragOver(event: DragEvent) {
		if (!isIllustrationFileDrag(event) || !data.selectedVolume) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		illustrationFileDragActive = true;
	}

	function handleIllustrationFileDragLeave() {
		if (!illustrationFileDragActive) return;
		illustrationFileDragDepth = Math.max(0, illustrationFileDragDepth - 1);
		if (illustrationFileDragDepth === 0) illustrationFileDragActive = false;
	}

	function handleIllustrationFileDrop(event: DragEvent) {
		if (!isIllustrationFileDrag(event) || !data.selectedVolume) return;
		event.preventDefault();
		const files = Array.from(event.dataTransfer?.files ?? []);
		resetIllustrationFileDrag();
		if (files.length) void uploadIllustrationImageFiles(files);
	}

	// Server order is authoritative: chapters are sorted before pagination and
	// volumes by the same vsort/vdir params (see +page.server.ts).
	const sortedVolumes = $derived(data.volumes);
	const sortedChapters = $derived(data.chapters);

	const statusLabels: Record<string, string> = {
		ongoing: adminStrings.contentStatusOngoing,
		completed: adminStrings.contentStatusCompleted,
		hiatus: adminStrings.contentStatusHiatus,
		dropped: adminStrings.contentStatusDropped
	};

	// URL-driven dialogs react to the id in page data, not to the first mount:
	// browser back/forward between ?edit=/?chapter=/?new= entries must re-open
	// (or clear) them. A handled marker keeps invalidateAll after an autosave
	// from re-opening a dialog the admin just closed.
	let handledEditBookId: string | null = null;
	let handledOpenChapterId: string | null = null;
	let handledEditIllustrationId: string | null = null;
	let handledIntent: ContentIntent | null = null;

	$effect(() => {
		const id = data.editBookId;
		if (!id) {
			handledEditBookId = null;
			return;
		}
		if (handledEditBookId === id) return;
		handledEditBookId = id;
		bookDialog = {
			book: untrack(() => data.books.find((book) => book.id === id) ?? null)
		};
	});

	$effect(() => {
		const id = data.openChapterId;
		if (!id) {
			handledOpenChapterId = null;
			return;
		}
		if (handledOpenChapterId === id) return;
		handledOpenChapterId = id;
		chapterDialogId = id;
	});

	$effect(() => {
		const id = data.editIllustrationId;
		if (!id) {
			handledEditIllustrationId = null;
			return;
		}
		if (handledEditIllustrationId === id) return;
		handledEditIllustrationId = id;
		illustrationDialog = {
			illustration:
				untrack(() => data.illustrations.find((illustration) => illustration.id === id)) ?? null
		};
	});

	$effect(() => {
		const intent = data.intent;
		if (!intent) {
			handledIntent = null;
			return;
		}
		if (handledIntent === intent) return;
		handledIntent = intent;
		if (intent === 'book') bookDialog = { book: null };
		else if (intent === 'volume' && untrack(() => data.selectedBook)) volumeDialogOpen = true;
		else if (intent === 'chapter' && untrack(() => data.selectedVolume)) chapterDialogId = 'new';
		else if (intent === 'illustration' && untrack(() => data.selectedVolume)) {
			illustrationBulkPickerOpen = true;
		}
	});

	function playChapterAudio(chapter: AdminChapter) {
		if (!chapter.audioUrl) return;
		audioStore.setQueueAndPlay(
			[
				{
					id: chapter.id,
					url: chapter.audioUrl,
					title: chapter.title,
					duration: chapter.durationSeconds,
					versionId: 'default',
					artwork: selectedVolume?.coverUrl ?? undefined,
					album: selectedVolume?.title ?? undefined,
					volumeId: selectedVolume?.id,
					bookId: selectedBook?.id
				}
			],
			0
		);
	}

	function notify(kind: 'success' | 'error', text: string) {
		if (kind === 'error') adminToast.error(text);
		else adminToast.success(text);
	}

	function notifyError(message: string) {
		adminToast.error(message);
	}

	async function bulkCreateIllustrations(
		items: Array<{ url: string; caption?: string }>,
		volumeId: string | null | undefined = data.selectedVolume?.id
	) {
		if (!items.length || !volumeId) return false;
		illustrationBulkSaving = true;
		try {
			const body = new URLSearchParams({
				volumeId,
				items: JSON.stringify(items)
			});
			const res = await fetch('?/illustrationBulkSave', {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body
			});
			const result = deserialize(await res.text());
			if (!res.ok || result.type === 'failure' || result.type === 'error') {
				const errMsg =
					result.type === 'failure'
						? (result.data as { error?: string } | undefined)?.error
						: undefined;
				notifyError(errMsg ?? adminStrings.contentBulkAddIllError);
				return false;
			}
			const count =
				result.type === 'success'
					? ((result.data as { count?: number } | undefined)?.count ?? items.length)
					: items.length;
			adminToast.success(adminStrings.contentBulkAddedIllPrefix + count);
			await invalidateAll();
			return true;
		} catch {
			notifyError(adminStrings.contentBulkAddIllError);
			return false;
		} finally {
			illustrationBulkSaving = false;
		}
	}

	async function handleBulkIllustrationPick(files: Array<{ url: string }>) {
		if (files.length) await bulkCreateIllustrations(files.map((file) => ({ url: file.url })));
	}

	function isIllustrationImageFile(file: File): boolean {
		return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
	}

	/**
	 * Uploads files through the same R2 API used by the import modal and pasted
	 * images, then appends them to the volume with the bulk-save action.
	 */
	async function uploadIllustrationImageFiles(files: File[]) {
		if (!files.length || activeTab !== 'illustrations' || !data.selectedVolume) return;
		if (illustrationBulkSaving) return;
		const volume = data.selectedVolume;
		const bookId = selectedBook?.id ?? null;
		const images = files.filter(isIllustrationImageFile);
		if (!images.length) {
			notifyError(adminStrings.contentIllustrationDropOnlyImages);
			return;
		}
		const accepted = images.slice(0, ILLUSTRATION_UPLOAD_LIMIT);
		if (images.length > accepted.length) {
			notifyError(adminStrings.contentIllustrationDropLimit(ILLUSTRATION_UPLOAD_LIMIT));
		}
		illustrationBulkSaving = true;
		let reportedError = false;
		try {
			const uploaded: Array<{ url: string }> = [];
			for (const file of accepted) {
				const form = new FormData();
				form.set('type', 'image');
				form.set('folder', 'illustrations');
				if (bookId) form.set('bookId', bookId);
				form.set('volumeId', volume.id);
				form.set('file', file);
				const res = await fetch('/api/admin/r2/files', { method: 'POST', body: form });
				const payload = await res.json().catch(() => null);
				if (!res.ok || !payload?.file?.url) {
					if (!reportedError) {
						notifyError(payload?.message ?? adminStrings.contentUploadImageError);
						reportedError = true;
					}
					continue;
				}
				uploaded.push({ url: payload.file.url });
			}
			if (uploaded.length) await bulkCreateIllustrations(uploaded, volume.id);
		} catch {
			if (!reportedError) notifyError(adminStrings.contentUploadImageError);
		} finally {
			illustrationBulkSaving = false;
		}
	}

	async function handleIllustrationPaste(event: ClipboardEvent) {
		if (activeTab !== 'illustrations' || !data.selectedVolume) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, [contenteditable="true"]')) return;
		const imageFiles: File[] = [];
		for (const item of Array.from(event.clipboardData?.items ?? [])) {
			if (item.kind !== 'file' || !item.type.startsWith('image/')) continue;
			const file = item.getAsFile();
			if (file) imageFiles.push(file);
		}
		if (!imageFiles.length) return;
		event.preventDefault();
		await uploadIllustrationImageFiles(imageFiles);
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		const onPaste = (event: ClipboardEvent) => void handleIllustrationPaste(event);
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	});

	function fileName(url: string): string {
		if (!url) return '—';
		try {
			const parsed = new URL(url, 'http://local');
			return decodeURIComponent(parsed.pathname.split('/').pop() ?? '') || url;
		} catch {
			return url;
		}
	}

	function navigate(params: {
		book?: string | null;
		volume?: string | null;
		tab?: ContentTab | null;
		edit?: string | null;
		chapter?: string | null;
		new?: ContentIntent | null;
		q?: string | null;
	}) {
		const url = new URL(page.url);
		const sameVolume =
			(params.book ?? null) === (selectedBook?.id ?? null) &&
			(params.volume ?? null) === (selectedVolume?.id ?? null);
		for (const key of ['book', 'volume', 'tab', 'edit', 'chapter', 'new', 'q']) {
			url.searchParams.delete(key);
		}
		if (!sameVolume) {
			url.searchParams.delete('cpage');
			url.searchParams.delete('ipage');
		}
		if (params.book) url.searchParams.set('book', params.book);
		if (params.volume) url.searchParams.set('volume', params.volume);
		if (params.tab) url.searchParams.set('tab', params.tab);
		if (params.edit) url.searchParams.set('edit', params.edit);
		if (params.chapter) url.searchParams.set('chapter', params.chapter);
		if (params.new) url.searchParams.set('new', params.new);
		if (params.q) url.searchParams.set('q', params.q);
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/content') + url.search + url.hash, {
			noScroll: true,
			keepFocus: true
		});
	}

	function selectBook(bookId: string) {
		bookDialog = null;
		volumeDialogOpen = false;
		chapterDialogId = null;
		illustrationDialog = null;
		navigate({ book: bookId, tab: 'chapters' });
	}

	function selectVolume(volumeId: string) {
		if (!selectedBook) return;
		chapterDialogId = null;
		illustrationDialog = null;
		navigate({ book: selectedBook.id, volume: volumeId, tab: activeTab });
	}

	function selectTab(tab: ContentTab) {
		navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab
		});
	}

	function handleSearchInput(event: Event) {
		const value = (event.currentTarget as HTMLInputElement).value;
		searchValue = value;
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => applySearch(value), 320);
	}

	function submitSearch() {
		clearTimeout(searchTimer);
		applySearch(searchValue);
	}

	function applySearch(value: string) {
		const query = value.trim();
		if (query === (data.q ?? '')) return;
		navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab: activeTab,
			q: query || null
		});
	}

	function clearSearch() {
		clearTimeout(searchTimer);
		searchValue = '';
		navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab: activeTab
		});
	}

	function openSearchBook(bookId: string) {
		selectBook(bookId);
	}

	function openSearchVolume(bookId: string, volumeId: string) {
		navigate({ book: bookId, volume: volumeId, tab: 'chapters' });
	}

	function openSearchChapter(bookId: string, volumeId: string, chapterId: string) {
		chapterDialogId = chapterId;
		navigate({ book: bookId, volume: volumeId, tab: 'chapters' });
	}

	function openSearchIllustration(bookId: string, volumeId: string) {
		navigate({ book: bookId, volume: volumeId, tab: 'illustrations' });
	}

	function openExternal(url: string | null) {
		if (!url) return;
		window.open(url, '_blank', 'noopener,noreferrer');
	}

	function plural(count: number, forms: readonly [string, string, string]): string {
		return pluralRu(count, forms[0], forms[1], forms[2]);
	}

	function statusLabel(status: string | null): string {
		return statusLabels[status ?? ''] ?? status ?? '—';
	}

	function statusVariant(status: string | null): 'secondary' | 'outline' {
		return status === 'completed' ? 'secondary' : 'outline';
	}

	function handleBookSaved(bookId: string) {
		const wasCreating = !bookDialog?.book;
		bookDialog = null;
		notify('success', wasCreating ? adminStrings.contentBookCreated : adminStrings.bookSaved);
		if (wasCreating && bookId) selectBook(bookId);
	}

	function handleBookDeleted(wasSelected: boolean) {
		notify('success', adminStrings.contentBookDeleted);
		if (wasSelected) void goto(resolve('/admin/content'));
	}

	function handleVolumeCreated(volumeId: string) {
		volumeDialogOpen = false;
		notify('success', adminStrings.contentVolumeCreated);
		if (selectedBook) {
			navigate({ book: selectedBook.id, volume: volumeId, tab: 'chapters' });
		}
	}

	function handleVolumeInlineSaved() {
		notify('success', adminStrings.volumeSaved);
	}

	function handleVolumeDeleted() {
		notify('success', adminStrings.contentVolumeDeleted);
		if (selectedBook) navigate({ book: selectedBook.id, tab: 'volume' });
	}

	function handleChapterDeleted(chapterId: string) {
		notify('success', adminStrings.contentChapterDeleted);
		if (chapterDialogId === chapterId) chapterDialogId = null;
	}

	function handleIllustrationDeleted(illustrationId: string) {
		notify('success', adminStrings.contentIllustrationDeleted);
		if (illustrationDialog?.illustration?.id === illustrationId) illustrationDialog = null;
	}

	function handleChapterSaved() {
		chapterDialogId = null;
	}

	function handleIllustrationSaved() {
		illustrationDialog = null;
	}

	/** Autosave in dialogs skips page invalidation; refresh once, without scrolling. */
	async function refreshKeepingScroll() {
		await preserveScroll(() => invalidateAll());
	}

	function closeIllustrationDialog() {
		illustrationDialog = null;
		void refreshKeepingScroll();
	}

	const reorderEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				const failure = result.data as { error?: string } | undefined;
				notifyError(failure?.error ?? adminStrings.contentBookOrderSaveError);
			} else if (result.type === 'error') {
				notifyError(adminStrings.contentBookOrderServerError);
			} else {
				notify('success', adminStrings.contentBookOrderSaved);
			}
			pendingBookOrder = '';
			await update({ reset: false });
		};
	};

	function startBookDrag(event: DragEvent, bookId: string) {
		draggedBookId = bookId;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', bookId);
		}
	}

	function allowBookDrop(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
	}

	async function dropBook(event: DragEvent, targetId: string) {
		event.preventDefault();
		const sourceId = draggedBookId ?? event.dataTransfer?.getData('text/plain') ?? '';
		draggedBookId = null;
		if (!sourceId || sourceId === targetId) return;
		const ids = data.books.map((book) => book.id);
		const from = ids.indexOf(sourceId);
		const to = ids.indexOf(targetId);
		if (from < 0 || to < 0) return;
		ids.splice(from, 1);
		ids.splice(to, 0, sourceId);
		pendingBookOrder = ids.join(',');
		// Let Svelte flush the hidden input value before submitting the form.
		await tick();
		reorderForm?.requestSubmit();
	}

	function endBookDrag() {
		draggedBookId = null;
	}

	onDestroy(() => {
		clearTimeout(searchTimer);
	});

	/**
	 * Settings forms keep their typed values after a successful save. SvelteKit's
	 * default enhance callback resets the form, which cleared inputs bound to
	 * component state (limits, completion audio) right after saving.
	 */
	function settingsEnhance(successMessage: string): SubmitFunction {
		return () =>
			async ({ result, update }) => {
				if (result.type === 'failure') {
					const failure = result.data as { error?: string } | undefined;
					notifyError(failure?.error ?? adminStrings.contentSettingsSaveError);
				} else if (result.type === 'error') {
					notifyError(adminStrings.contentSettingsServerError);
				} else {
					notify('success', successMessage);
					// Settings are saved without invalidateAll (to keep this large page from
					// remounting); apply the new mirror/proxy values for subsequent renders
					// immediately so a toggled «Через сайт» works without a reload.
					configureMirrors(mirrors);
					configureMediaProxy(Boolean(mediaProxyEnabled));
				}
				// Settings live in local state after saving, so page data does not need
				// a full invalidation (it used to remount the block and close it).
				await preserveScroll(() => update({ reset: false, invalidateAll: false }));
			};
	}

	const moveEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				const failure = result.data as { error?: string } | undefined;
				notifyError(failure?.error ?? adminStrings.contentReorderError);
			} else if (result.type === 'error') {
				notifyError(adminStrings.contentReorderServerError);
			}
			await preserveScroll(() => update({ reset: false }));
		};
	};
</script>

<svelte:head><title>{adminTitle(adminStrings.contentTitle)}</title></svelte:head>

<div class="space-y-5">
	<header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<h1 class="type-page-title">{adminStrings.contentTitle}</h1>
			<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
				{adminStrings.contentSubtitle}
			</p>
		</div>
		<div class="flex shrink-0 flex-wrap items-center gap-2">
			<Badge variant="outline" class="gap-1 font-mono text-[11px]">
				<BookOpen class="h-3 w-3" />
				{data.books.length}
				{plural(data.books.length, adminStrings.contentBookForms)}
			</Badge>
			<Button size="sm" class="gap-1.5" onclick={() => (bookDialog = { book: null })}>
				<Plus class="h-4 w-4" />
				{adminStrings.bookNewTitle}
			</Button>
		</div>
	</header>

	<details bind:open={mediaSectionOpen} class="rounded-xl border border-border/60 bg-card">
		<summary class="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-semibold">
			<Upload class="h-4 w-4 text-primary" />
			{adminStrings.contentMediaAndUploads}
		</summary>
		<div class="space-y-6 border-t border-border/50 p-4">
			<form
				method="POST"
				action="?/saveUploadSettings"
				use:enhance={settingsEnhance(adminStrings.contentUploadLimitsSaved)}
				class="space-y-3"
			>
				<p class="text-xs text-muted-foreground">
					{adminStrings.contentUploadLimitsDesc}
				</p>
				<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
					<label class="space-y-1 text-xs">
						{adminStrings.contentImagesLabel}
						<Input name="imageMaxMb" type="number" min="1" max="2048" bind:value={imageMaxMb} />
					</label>
					<label class="space-y-1 text-xs">
						{adminStrings.contentAudioLabel}
						<Input name="audioMaxMb" type="number" min="1" max="2048" bind:value={audioMaxMb} />
					</label>
					<label class="space-y-1 text-xs">
						{adminStrings.contentVideoLabel}
						<Input name="videoMaxMb" type="number" min="1" max="2048" bind:value={videoMaxMb} />
					</label>
					<label class="space-y-1 text-xs">
						{adminStrings.contentDocumentsLabel}
						<Input
							name="documentMaxMb"
							type="number"
							min="1"
							max="2048"
							bind:value={documentMaxMb}
						/>
					</label>
				</div>
				<Button type="submit" size="sm">{adminStrings.contentSaveLimitsBtn}</Button>
			</form>

			<form
				method="POST"
				action="?/saveCompletionAudioSettings"
				use:enhance={settingsEnhance(adminStrings.contentCompletionAudioSaved)}
				class="space-y-3"
			>
				<p class="text-xs text-muted-foreground">
					{adminStrings.contentCompletionAudioDesc}
				</p>
				<input type="hidden" name="completionAudioEnabled" value={String(completionAudioEnabled)} />
				<label class="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
					<span>{adminStrings.contentPlayAudioLabel}</span>
					<Switch
						bind:checked={completionAudioEnabled}
						aria-label={adminStrings.contentPlayAudioLabel}
					/>
				</label>
				<input type="hidden" name="completionAudioUrl" value={completionAudioUrl} />
				{#if completionAudioUrl}
					<audio
						controls
						preload="none"
						src={resolveMediaUrl(completionAudioUrl)}
						class="w-full"
						aria-label={adminStrings.contentCompletionAudioAria}
					></audio>
					<p class="truncate font-mono text-[11px] text-muted-foreground">
						{fileName(completionAudioUrl)}
					</p>
				{:else}
					<p class="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
						{adminStrings.contentAudioNotSelected}
					</p>
				{/if}
				<div class="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="gap-1.5"
						onclick={() => (mediaPickerOpen = true)}
					>
						<FolderOpen class="h-3.5 w-3.5" />
						{completionAudioUrl
							? adminStrings.chapterReplaceAudioR2
							: adminStrings.chapterSelectAudioR2}
					</Button>
					{#if completionAudioUrl}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onclick={() => (completionAudioUrl = '')}
						>
							{adminStrings.chapterRemoveAudioBtn}
						</Button>
					{/if}
				</div>
				<Button type="submit" size="sm">{adminStrings.contentSaveAudioBtn}</Button>
			</form>
			<form
				method="POST"
				action="?/saveMirrors"
				use:enhance={settingsEnhance(adminStrings.contentMirrorsSaved)}
				bind:this={mirrorsForm}
				class="space-y-4 border-t border-border/50 pt-4"
			>
				<div class="flex items-center gap-2">
					<Server class="h-4 w-4 text-primary" />
					<p class="text-sm font-semibold">{adminStrings.contentNetworkAndMirrors}</p>
				</div>
				<input type="hidden" name="mirrors" value={JSON.stringify(mirrors)} />
				<input type="hidden" name="mediaProxyEnabled" value={String(mediaProxyEnabled)} />
				<label
					class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
				>
					<span>
						<span class="block text-sm font-semibold">{adminStrings.contentViaSiteLabel}</span>
						<span class="text-xs text-muted-foreground">
							{adminStrings.contentViaSiteDesc}
						</span>
					</span>
					<Switch
						bind:checked={mediaProxyEnabled}
						onCheckedChange={() => void autosaveMirrorSwitches()}
						aria-label={adminStrings.contentViaSiteAria}
					/>
				</label>
				{#each mirrors as mirror (mirror.id)}
					<div class="rounded-xl border bg-card p-4">
						<div class="flex items-center gap-2">
							<Input
								bind:value={mirror.label}
								placeholder={adminStrings.contentMirrorTitlePlaceholder}
								maxlength={120}
								class="min-w-0 flex-1"
							/>
							<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
								{adminStrings.adScheduleEnabledLabel}
								<Switch
									bind:checked={mirror.enabled}
									onCheckedChange={() => void autosaveMirrorSwitches()}
									aria-label={`${adminStrings.contentShowMirrorAriaPrefix}${mirror.label}`}
								/>
							</label>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="text-muted-foreground hover:text-destructive"
								onclick={() => removeMirror(mirror.id)}
								aria-label={`${adminStrings.contentDeleteMirrorAriaPrefix}${mirror.label}`}
							>
								<Trash2 class="h-4 w-4" />
							</Button>
						</div>
						<div class="mt-2 grid gap-2 sm:grid-cols-[1fr_190px]">
							<Input bind:value={mirror.host} placeholder="files.example.com" maxlength={255} />
							<select
								bind:value={mirror.autoRole}
								class="h-9 rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
								aria-label={`${adminStrings.contentAutoSelectMirrorAriaPrefix}${mirror.label}`}
							>
								<option value="default">{adminStrings.contentMirrorAutoDefault}</option>
								<option value="ru">{adminStrings.contentMirrorAutoRu}</option>
								<option value="none">{adminStrings.contentMirrorAutoNone}</option>
							</select>
						</div>
						<Textarea
							bind:value={mirror.description}
							placeholder={adminStrings.contentMirrorDescPlaceholder}
							rows={2}
							maxlength={500}
							class="mt-2"
						/>
					</div>
				{/each}
				<div class="flex flex-wrap gap-2">
					<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addMirror}>
						<Plus class="h-4 w-4" />
						{adminStrings.contentAddMirrorBtn}
					</Button>
					<Button type="submit" size="sm">{adminStrings.contentSaveMirrorsBtn}</Button>
				</div>
			</form>
			<R2FilePicker
				bind:open={mediaPickerOpen}
				type="audio"
				defaultFolder="audio"
				bookId={data.selectedBook?.id ?? null}
				volumeId={data.selectedVolume?.id ?? null}
				onSelect={handleMediaSelect}
			/>
			<R2FilePicker
				bind:open={illustrationBulkPickerOpen}
				type="image"
				multiple
				defaultFolder="illustrations"
				bookId={data.selectedBook?.id ?? null}
				volumeId={data.selectedVolume?.id ?? null}
				onSelect={() => {}}
				onSelectMany={handleBulkIllustrationPick}
			/>
		</div>
	</details>

	<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
		<div class="relative w-full max-w-xl">
			<Search class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
			<Input
				value={searchValue}
				oninput={handleSearchInput}
				onkeydown={(event) => {
					if (event.key === 'Enter') {
						event.preventDefault();
						submitSearch();
					}
				}}
				placeholder={adminStrings.contentSearchPlaceholder}
				aria-label={adminStrings.contentSearchAria}
				autocomplete="off"
				class="pr-8 pl-8 text-sm"
			/>
			{#if searchValue}
				<button
					type="button"
					class="absolute top-1.5 right-1.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					onclick={clearSearch}
					aria-label={adminStrings.contentClearSearchAria}
				>
					<X class="h-4 w-4" />
				</button>
			{/if}
		</div>
		{#if data.search}
			<Badge variant="secondary" class="self-start font-mono text-[11px]">
				{adminStrings.contentFoundPrefix}{data.search.total}
			</Badge>
		{/if}
	</div>

	{#if data.search}
		<section class="space-y-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 class="flex items-center gap-2 text-sm font-semibold">
						<Search class="h-4 w-4 text-primary" />
						{adminStrings.contentSearchResultsPrefix}{data.search
							.q}{adminStrings.contentSearchResultsSuffix}
					</h2>
					<p class="mt-1 text-xs text-muted-foreground">
						{adminStrings.contentSearchResultsDesc}
					</p>
				</div>
				<Button variant="outline" size="sm" onclick={clearSearch}
					>{adminStrings.contentClearSearchBtn}</Button
				>
			</div>

			{#if data.search.total === 0}
				<Card class="border-border/50">
					<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
						<Search class="h-9 w-9 text-muted-foreground" />
						<p class="text-sm font-medium">{adminStrings.analyticsNothingFound}</p>
						<p class="max-w-sm text-xs text-muted-foreground">
							{adminStrings.contentSearchEmptyHint}
						</p>
					</CardContent>
				</Card>
			{:else}
				<div class="grid gap-3 lg:grid-cols-2">
					{#if data.search.books.length > 0}
						<Card class="border-border/50">
							<CardHeader class="pb-2">
								<CardTitle class="text-sm"
									>{adminStrings.contentBooksLabel} ({data.search.books.length})</CardTitle
								>
							</CardHeader>
							<CardContent class="space-y-1">
								{#each data.search.books as hit (hit.id)}
									<button
										type="button"
										class="flex w-full items-center gap-2 rounded-md p-2 text-left transition hover:bg-muted/50"
										onclick={() => openSearchBook(hit.id)}
									>
										{#if hit.coverUrl}
											<BlurhashImage
												src={hit.coverUrl}
												alt=""
												class="h-12 w-8 shrink-0 rounded object-cover"
												blurhash={hit.blurhash}
											/>
										{:else}
											<BookOpen class="h-4 w-4 shrink-0 text-muted-foreground" />
										{/if}
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-medium">{hit.title}</p>
											<p class="truncate font-mono text-[10px] text-muted-foreground">{hit.id}</p>
										</div>
										<Badge variant={statusVariant(hit.status)} class="text-xs">
											{statusLabel(hit.status)}
										</Badge>
									</button>
								{/each}
							</CardContent>
						</Card>
					{/if}

					{#if data.search.volumes.length > 0}
						<Card class="border-border/50">
							<CardHeader class="pb-2">
								<CardTitle class="text-sm"
									>{adminStrings.contentVolumesLabel} ({data.search.volumes.length})</CardTitle
								>
							</CardHeader>
							<CardContent class="space-y-1">
								{#each data.search.volumes as hit (hit.id)}
									<button
										type="button"
										class="flex w-full items-center gap-2 rounded-md p-2 text-left transition hover:bg-muted/50"
										onclick={() => openSearchVolume(hit.bookId, hit.id)}
									>
										<Layers class="h-4 w-4 shrink-0 text-muted-foreground" />
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-medium">
												{hit.volumeNumber
													? `${adminStrings.contentVolumePrefix}${hit.volumeNumber}`
													: adminStrings.volumeNumberPlaceholder}: {hit.title}
											</p>
											<p class="truncate text-xs text-muted-foreground">{hit.bookTitle}</p>
										</div>
									</button>
								{/each}
							</CardContent>
						</Card>
					{/if}

					{#if data.search.chapters.length > 0}
						<Card class="border-border/50">
							<CardHeader class="pb-2">
								<CardTitle class="text-sm"
									>{adminStrings.contentChaptersLabel} ({data.search.chapters.length})</CardTitle
								>
							</CardHeader>
							<CardContent class="space-y-1">
								{#each data.search.chapters as hit (hit.id)}
									<button
										type="button"
										class="flex w-full items-center gap-2 rounded-md p-2 text-left transition hover:bg-muted/50"
										onclick={() => openSearchChapter(hit.bookId, hit.volumeId, hit.id)}
									>
										<Disc3 class="h-4 w-4 shrink-0 text-muted-foreground" />
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-medium">
												{adminStrings.chapterRangeSinglePrefix}{hit.chapterNumber}: {hit.title}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{hit.bookTitle} · {hit.volumeNumber
													? `${adminStrings.contentVolumePrefix}${hit.volumeNumber}`
													: adminStrings.volumeNumberPlaceholder} · {formatDuration(
													hit.durationSeconds
												)}
											</p>
										</div>
									</button>
								{/each}
							</CardContent>
						</Card>
					{/if}

					{#if data.search.tracks.length > 0}
						<Card class="border-border/50">
							<CardHeader class="pb-2">
								<CardTitle class="text-sm"
									>{adminStrings.chapterArchiveTitle} ({data.search.tracks.length})</CardTitle
								>
							</CardHeader>
							<CardContent class="space-y-1">
								{#each data.search.tracks as hit (hit.id)}
									<button
										type="button"
										class="flex w-full items-center gap-2 rounded-md p-2 text-left transition hover:bg-muted/50"
										onclick={() => openSearchChapter(hit.bookId, hit.volumeId, hit.chapterId)}
									>
										<Archive class="h-4 w-4 shrink-0 text-muted-foreground" />
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-medium">{hit.title}</p>
											<p class="truncate text-xs text-muted-foreground">
												{hit.bookTitle} · {hit.volumeNumber
													? `${adminStrings.contentVolumePrefix}${hit.volumeNumber}`
													: adminStrings.volumeNumberPlaceholder} · {adminStrings.chapterRangeSinglePrefix}{hit.chapterNumber}:
												{hit.chapterTitle}
											</p>
										</div>
										<Badge variant="outline" class="text-[10px]">{hit.versionId}</Badge>
									</button>
								{/each}
							</CardContent>
						</Card>
					{/if}

					{#if data.search.illustrations.length > 0}
						<Card class="border-border/50">
							<CardHeader class="pb-2">
								<CardTitle class="text-sm"
									>{adminStrings.contentIllustrationsLabel} ({data.search.illustrations
										.length})</CardTitle
								>
							</CardHeader>
							<CardContent class="space-y-1">
								{#each data.search.illustrations as hit (hit.id)}
									<button
										type="button"
										class="flex w-full items-center gap-2 rounded-md p-2 text-left transition hover:bg-muted/50"
										onclick={() => openSearchIllustration(hit.bookId, hit.volumeId)}
									>
										<BlurhashImage
											src={hit.imageUrl}
											alt=""
											class="h-10 w-14 shrink-0 rounded object-cover"
											blurhash={hit.blurhash}
										/>
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-medium">
												{hit.caption || adminStrings.contentNoCaption}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{hit.bookTitle} · {hit.volumeNumber
													? `${adminStrings.contentVolumePrefix}${hit.volumeNumber}`
													: adminStrings.volumeNumberPlaceholder}
											</p>
										</div>
									</button>
								{/each}
							</CardContent>
						</Card>
					{/if}
				</div>
			{/if}
		</section>
	{:else}
		{#if data.books.length === 0}
			<Card class="border-border/50">
				<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
					<BookOpen class="h-9 w-9 text-muted-foreground" />
					<p class="text-sm font-medium">{adminStrings.contentNoBooksYet}</p>
					<p class="max-w-md text-xs text-muted-foreground">
						{adminStrings.contentNoBooksHint}
					</p>
					<Button size="sm" class="mt-2 gap-1.5" onclick={() => (bookDialog = { book: null })}>
						<Plus class="h-4 w-4" />
						{adminStrings.bookCreateBtn}
					</Button>
				</CardContent>
			</Card>
		{:else}
			<form
				bind:this={reorderForm}
				method="POST"
				action="?/booksReorder"
				use:enhance={reorderEnhance}
				class="hidden"
			>
				<input type="hidden" name="order" value={pendingBookOrder} />
			</form>
			<section class="space-y-2">
				<div class="flex items-center justify-between gap-2">
					<h2 class="flex items-center gap-2 text-sm font-semibold">
						<BookOpen class="h-4 w-4 text-primary" />
						{adminStrings.contentBooksLabel}
						<span class="font-mono text-xs text-muted-foreground">({data.books.length})</span>
					</h2>
				</div>
				<div
					bind:this={bookScroller}
					class="flex gap-2.5 overflow-x-auto pb-1"
					role="list"
					aria-label={adminStrings.contentBooksLabel}
				>
					{#each data.books as book (book.id)}
						{@const selected = selectedBook?.id === book.id}
						<div
							role="listitem"
							data-book-id={book.id}
							aria-label={adminStrings.contentBookDragPrefix +
								book.title +
								adminStrings.contentBookDragSuffix}
							draggable="true"
							title={adminStrings.contentDragTitle}
							ondragstart={(event) => startBookDrag(event, book.id)}
							ondragover={allowBookDrop}
							ondrop={(event) => dropBook(event, book.id)}
							ondragend={endBookDrag}
							class={cn(
								'w-57.5 shrink-0 cursor-grab rounded-xl border bg-card p-2.5 transition active:cursor-grabbing',
								selected
									? 'border-primary shadow-sm ring-1 ring-primary/25'
									: 'border-border/50 hover:border-primary/30',
								draggedBookId === book.id && 'opacity-50'
							)}
						>
							<div class="relative flex w-full items-start gap-2.5">
								<button
									type="button"
									class="absolute inset-0 z-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									aria-label={adminStrings.contentSelectBookAria(book.title)}
									onclick={() => selectBook(book.id)}
								></button>
								{#if book.coverUrl}
									<button
										type="button"
										title={adminStrings.contentOpenCoverTitle}
										class="relative z-10 block h-16 w-11 shrink-0 cursor-zoom-in overflow-hidden rounded border border-border/40 bg-muted"
										onclick={() => openMedia(book.coverUrl, book.title)}
									>
										<BlurhashImage
											src={book.coverUrl}
											alt={book.title}
											class="h-full w-full object-cover"
											blurhash={book.blurhash}
										/>
									</button>
								{:else}
									<div
										class="pointer-events-none relative z-10 flex h-16 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-border/40 bg-muted"
									>
										<BookOpen class="h-4 w-4 text-muted-foreground" />
									</div>
								{/if}
								<div class="pointer-events-none relative z-10 min-w-0 flex-1">
									<div class="min-w-0 flex-1">
										<span class="line-clamp-2 text-sm leading-tight font-semibold"
											>{book.title}</span
										>
										<p class="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
											{book.id}
										</p>
										<div class="mt-1 flex flex-wrap gap-1">
											<Badge variant={statusVariant(book.status)} class="text-xs">
												{statusLabel(book.status)}
											</Badge>
											<Badge variant="outline" class="text-xs"
												>{adminStrings.contentVolumesCountPrefix}{book.volumeCount}</Badge
											>
											{#if book.homeVideoUrl || book.homeImageUrl}
												<Badge variant="secondary" class="text-xs"
													>{adminStrings.contentHomeBadge}</Badge
												>
											{/if}
										</div>
									</div>
								</div>
							</div>
							<div class="mt-2 flex items-center justify-between border-t border-border/40 pt-1">
								<span class="flex items-center gap-1 text-[10px] text-muted-foreground">
									<GripVertical class="h-3 w-3" />
									{book.themeColor ? '#' + book.themeColor : adminStrings.contentNoTheme}
								</span>
								<div class="flex items-center gap-0.5">
									<Button
										size="icon-xs"
										variant="ghost"
										href={resolve(`/books/${book.id}` as '/')}
										target="_blank"
										rel="noreferrer"
										title={adminStrings.contentOpenBookOnSiteTitle}
										aria-label={adminStrings.contentOpenBookOnSiteAriaPrefix +
											book.title +
											adminStrings.contentOpenBookOnSiteAriaSuffix}
									>
										<ExternalLink class="h-3 w-3" />
									</Button>
									<Button
										size="icon-xs"
										variant="ghost"
										title={adminStrings.bookEditTitle}
										aria-label={adminStrings.contentEditBookAriaPrefix + book.title}
										onclick={() => (bookDialog = { book })}
									>
										<Pencil class="h-3 w-3" />
									</Button>
									<ConfirmDeleteForm
										id={book.id}
										action="?/bookDelete"
										title={`${strings.common.delete} «${book.title}»?`}
										description={adminStrings.contentDeleteBookConfirmDesc}
										requireConfirmation
										confirmationDescription={adminStrings.contentDeleteBookModalDesc}
										onDeleted={() => handleBookDeleted(selected)}
										onError={notifyError}
									/>
								</div>
							</div>
						</div>
					{/each}
					<div role="listitem" class="flex shrink-0">
						<button
							type="button"
							class="flex w-35 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
							onclick={() => (bookDialog = { book: null })}
						>
							<Plus class="h-4 w-4" />
							{adminStrings.bookNewTitle}
						</button>
					</div>
				</div>
			</section>

			{#if selectedBook}
				<section class="space-y-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="flex items-center gap-2 text-sm font-semibold">
							<Layers class="h-4 w-4 text-primary" />
							{adminStrings.contentVolumesLabel}
							<span class="font-mono text-xs text-muted-foreground">({data.volumes.length})</span>
						</h2>
						<div class="flex flex-wrap items-center justify-end gap-1.5">
							<select
								value={volumeSort}
								onchange={(event) =>
									updateSortQuery({ vsort: (event.currentTarget as HTMLSelectElement).value })}
								aria-label={adminStrings.contentSortVolumesAria}
								class="flex h-8 rounded-md border border-input bg-background px-2 text-xs shadow-xs"
							>
								{#each volumeSortOptions as option (option.value)}
									<option value={option.value}>{option.label}</option>
								{/each}
							</select>
							<Button
								size="icon-sm"
								variant="outline"
								title={volumeDirection === 'asc'
									? adminStrings.contentVolumesAsc
									: adminStrings.contentVolumesDesc}
								aria-label={volumeDirection === 'asc'
									? adminStrings.contentVolumesAsc
									: adminStrings.contentVolumesDesc}
								onclick={() => {
									updateSortQuery({ vdir: volumeDirection === 'asc' ? 'desc' : 'asc' });
								}}
							>
								{#if volumeDirection === 'asc'}
									<ArrowUp class="h-3.5 w-3.5" />
								{:else}
									<ArrowDown class="h-3.5 w-3.5" />
								{/if}
							</Button>
							<Button
								size="sm"
								variant="outline"
								class="gap-1.5"
								onclick={() => (volumeDialogOpen = true)}
							>
								<Plus class="h-3.5 w-3.5" />
								{adminStrings.newVolumeTitle}
							</Button>
						</div>
					</div>

					{#if data.volumes.length === 0}
						<div class="rounded-xl border border-dashed border-border/60 p-6 text-center">
							<p class="text-sm font-medium">
								{adminStrings.contentBookNoVolumesPrefix}{selectedBook.title}{adminStrings.contentBookNoVolumesSuffix}
							</p>
							<p class="mt-1 text-xs text-muted-foreground">
								{adminStrings.contentBookNoVolumesHint}
							</p>
							<Button size="sm" class="mt-3 gap-1.5" onclick={() => (volumeDialogOpen = true)}>
								<Plus class="h-4 w-4" />
								{adminStrings.volumeCreateBtn}
							</Button>
						</div>
					{:else}
						<div
							bind:this={volumeScroller}
							class="admin-scrollbar-visible flex gap-2 overflow-x-auto pb-2"
						>
							{#each sortedVolumes as volume (volume.id)}
								{@const selected = selectedVolume?.id === volume.id}
								<div
									data-volume-id={volume.id}
									class={cn(
										'group relative flex w-55 shrink-0 items-center gap-2 rounded-lg border p-2 text-left transition',
										selected
											? 'border-primary bg-primary/5 ring-1 ring-primary/25'
											: 'border-border/50 bg-card hover:border-primary/30'
									)}
								>
									<button
										type="button"
										class="absolute inset-0 z-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
										aria-label={adminStrings.contentSelectVolumeAria(volume.title)}
										onclick={() => selectVolume(volume.id)}
									></button>
									{#if volume.coverUrl}
										<button
											type="button"
											title={adminStrings.contentOpenCoverTitle}
											class="relative z-10 block h-14 w-10 shrink-0 cursor-zoom-in overflow-hidden rounded border border-border/40 bg-muted"
											onclick={() => openMedia(volume.coverUrl, volume.title)}
										>
											<BlurhashImage
												src={volume.coverUrl}
												alt={volume.title}
												class="h-full w-full object-cover"
												blurhash={volume.blurhash}
											/>
										</button>
									{:else}
										<div
											class="pointer-events-none relative z-10 flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-border/40 bg-muted"
										>
											<Layers class="h-4 w-4 text-muted-foreground" />
										</div>
									{/if}
									<div class="pointer-events-none relative z-10 min-w-0 flex-1">
										<div class="flex items-center justify-between gap-2">
											<span class="font-mono text-[10px] text-muted-foreground">
												{adminStrings.contentVolumePrefix}{volume.volumeNumber ?? '—'}
											</span>
											<Badge variant={statusVariant(volume.status)} class="text-xs">
												{statusLabel(volume.status)}
											</Badge>
										</div>
										<div class="mt-0.5 flex min-w-0 items-center gap-0.5">
											<span
												class="block min-w-0 truncate text-left text-xs font-semibold group-hover:underline"
												>{volume.title}</span
											>
											{#if selectedBook}
												<Button
													href={resolve(`/books/${selectedBook.id}/${volume.id}` as '/')}
													target="_blank"
													rel="noreferrer"
													variant="ghost"
													size="icon-xs"
													class="pointer-events-auto relative z-10 shrink-0 text-muted-foreground"
													title={adminStrings.contentOpenVolumeOnSiteTitle}
													aria-label={adminStrings.contentOpenVolumeOnSiteTitle +
														': ' +
														volume.title}
												>
													<ExternalLink class="h-3 w-3" />
												</Button>
											{/if}
										</div>
										<p class="mt-1 text-[10px] text-muted-foreground">
											{volume.chapterCount}{adminStrings.contentChapterShortSuffix} · {volume.illustrationCount}{adminStrings.contentIllShortSuffix}
										</p>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</section>
			{/if}

			{#if selectedVolume}
				<div class="space-y-4">
					<Card class="border-border/50">
						<CardContent
							class="flex flex-col gap-4 p-4 lg:flex-row lg:items-start lg:justify-between"
						>
							<div class="flex min-w-0 items-start gap-3">
								<div
									class="h-20 w-14 shrink-0 overflow-hidden rounded-md border border-border/40 bg-muted"
								>
									{#if selectedVolume.coverUrl}
										<button
											type="button"
											class="group relative h-full w-full cursor-zoom-in"
											title={adminStrings.contentOpenCoverTitle}
											onclick={() => openMedia(selectedVolume.coverUrl, selectedVolume.title)}
										>
											<BlurhashImage
												src={selectedVolume.coverUrl}
												alt={selectedVolume.title}
												class="h-full w-full object-cover"
												blurhash={selectedVolume.blurhash}
											/>
											<span
												class="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100"
											>
												<ImageIcon class="h-4 w-4" />
											</span>
										</button>
									{:else}
										<div class="flex h-full w-full items-center justify-center">
											<Layers class="h-5 w-5 text-muted-foreground" />
										</div>
									{/if}
								</div>
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
										<BookOpen class="h-3 w-3" />
										<span class="truncate">{selectedBook?.title}</span>
										<ChevronRight class="h-3 w-3 shrink-0" />
										<span class="truncate"
											>{adminStrings.contentVolumePrefix}{selectedVolume.volumeNumber ?? '—'}</span
										>
									</div>
									<h2 class="mt-1 truncate text-xl font-bold tracking-tight">
										{#if selectedBook}
											<a
												href={resolve('/books/[bookId]/[volumeId]', {
													bookId: selectedBook.id,
													volumeId: selectedVolume.id
												})}
												class="transition hover:underline">{selectedVolume.title}</a
											>
										{:else}
											{selectedVolume.title}
										{/if}
									</h2>
									<div class="mt-2 flex flex-wrap items-center gap-1.5">
										{#if !selectedVolume.published}
											<Badge variant="secondary">{adminStrings.volumeDraftBadge}</Badge>
										{/if}
										<Badge variant={statusVariant(selectedVolume.status)}>
											{statusLabel(selectedVolume.status)}
										</Badge>
										<Badge variant="outline" class="gap-1">
											<Disc3 class="h-3 w-3" />
											{selectedVolume.chapterCount}
											{plural(selectedVolume.chapterCount, adminStrings.contentChapterForms)}
										</Badge>
										<Badge variant="outline" class="gap-1">
											<Archive class="h-3 w-3" />
											{selectedVolume.archiveCount}{adminStrings.contentInArchiveSuffix}
										</Badge>
										<Badge variant="outline" class="gap-1">
											<ImageIcon class="h-3 w-3" />
											{selectedVolume.illustrationCount}
											{plural(
												selectedVolume.illustrationCount,
												adminStrings.contentIllustrationForms
											)}
										</Badge>
									</div>
								</div>
							</div>
							<div class="flex shrink-0 flex-wrap gap-2">
								{#if selectedBook}
									<Button
										href={'/books/' + selectedBook.id + '/' + selectedVolume.id}
										target="_blank"
										variant="outline"
										size="sm"
										class="gap-1.5"
									>
										<ExternalLink class="h-3.5 w-3.5" />
										{adminStrings.contentOnSiteBtn}
									</Button>
								{/if}
								<Button
									variant="outline"
									size="sm"
									class="gap-1.5"
									onclick={() => selectTab('volume')}
								>
									<Pencil class="h-3.5 w-3.5" />
									{adminStrings.contentEditVolumeBtn}
								</Button>
							</div>
						</CardContent>
					</Card>

					<div class="flex flex-wrap items-center gap-1 rounded-lg bg-muted/60 p-1">
						<button
							type="button"
							class={cn(
								'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition',
								activeTab === 'chapters'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							)}
							onclick={() => selectTab('chapters')}
						>
							<Disc3 class="h-3.5 w-3.5" />
							{adminStrings.contentChaptersLabel}
							<span class="font-mono text-[10px] text-muted-foreground"
								>{selectedVolume.chapterCount}</span
							>
						</button>
						<button
							type="button"
							class={cn(
								'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition',
								activeTab === 'illustrations'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							)}
							onclick={() => selectTab('illustrations')}
						>
							<ImageIcon class="h-3.5 w-3.5" />
							{adminStrings.contentIllustrationsLabel}
							<span class="font-mono text-[10px] text-muted-foreground">
								{selectedVolume.illustrationCount}
							</span>
						</button>
						<button
							type="button"
							class={cn(
								'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition',
								activeTab === 'volume'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							)}
							onclick={() => selectTab('volume')}
						>
							<Layers class="h-3.5 w-3.5" />
							{adminStrings.contentVolumeTab}
						</button>
					</div>

					{#if activeTab === 'chapters'}
						<Card class="border-border/50">
							<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
								<div>
									<CardTitle class="flex items-center gap-2 text-base">
										<Disc3 class="h-4 w-4 text-primary" />
										{adminStrings.contentChaptersLabel}
									</CardTitle>
									<CardDescription class="mt-1 text-xs">
										{selectedVolume.chapterCount}
										{plural(selectedVolume.chapterCount, adminStrings.contentChapterForms)} · {formatDuration(
											totalDuration
										)}{adminStrings.contentTotalDurationSuffix}
									</CardDescription>
								</div>
								<div class="flex flex-wrap items-center justify-end gap-1.5">
									<select
										value={chapterSort}
										onchange={(event) =>
											updateSortQuery({
												csort: (event.currentTarget as HTMLSelectElement).value,
												cpage: null
											})}
										aria-label={adminStrings.contentSortChaptersAria}
										class="flex h-8 rounded-md border border-input bg-background px-2 text-xs shadow-xs"
									>
										{#each chapterSortOptions as option (option.value)}
											<option value={option.value}>{option.label}</option>
										{/each}
									</select>
									<Button
										size="icon-sm"
										variant="outline"
										title={chapterDirection === 'asc'
											? adminStrings.contentChaptersAsc
											: adminStrings.contentChaptersDesc}
										aria-label={chapterDirection === 'asc'
											? adminStrings.contentChaptersAsc
											: adminStrings.contentChaptersDesc}
										onclick={() => {
											updateSortQuery({
												cdir: chapterDirection === 'asc' ? 'desc' : 'asc',
												cpage: null
											});
										}}
									>
										{#if chapterDirection === 'asc'}
											<ArrowUp class="h-3.5 w-3.5" />
										{:else}
											<ArrowDown class="h-3.5 w-3.5" />
										{/if}
									</Button>
									<Button
										size="sm"
										class="gap-1.5"
										onclick={() => (chapterDialogId = 'new')}
										disabled={!selectedVolume}
									>
										<Plus class="h-3.5 w-3.5" />
										{adminStrings.contentAddChapterBtn}
									</Button>
									<Button
										size="sm"
										variant="outline"
										class="gap-1.5"
										onclick={() => (driveImportOpen = true)}
										disabled={!selectedVolume}
									>
										<Upload class="h-3.5 w-3.5" />
										{adminStrings.driveImportButton}
									</Button>
								</div>
							</CardHeader>
							<CardContent class="p-0">
								{#if data.chapters.length === 0}
									<div class="flex flex-col items-center gap-1 px-4 py-12 text-center">
										<Disc3 class="h-8 w-8 text-muted-foreground" />
										<p class="text-sm font-medium">{adminStrings.contentNoChaptersYet}</p>
										<p class="text-xs text-muted-foreground">
											{adminStrings.contentNoChaptersHint}
										</p>
										<Button
											size="sm"
											class="mt-2 gap-1.5"
											onclick={() => (chapterDialogId = 'new')}
										>
											<Plus class="h-4 w-4" />
											{adminStrings.contentAddFirstChapterBtn}
										</Button>
									</div>
								{:else}
									<Table class="table-fixed">
										<TableHeader>
											<TableRow>
												<TableHead class="w-14">{adminStrings.contentColNumber}</TableHead>
												<TableHead>{adminStrings.contentColChapter}</TableHead>
												<TableHead class="hidden w-24 sm:table-cell"
													>{adminStrings.contentColTime}</TableHead
												>
												<TableHead class="hidden w-16 md:table-cell"
													>{adminStrings.contentColTg}</TableHead
												>
												<TableHead class="hidden w-24 sm:table-cell"
													>{adminStrings.contentColVersions}</TableHead
												>
												<TableHead class="w-38 text-right sm:w-30"
													>{adminStrings.contentColActions}</TableHead
												>
											</TableRow>
										</TableHeader>
										<TableBody>
											{#each sortedChapters as chapter (chapter.id)}
												{@const chapterTracks = tracksByChapter[chapter.id] ?? []}
												<TableRow>
													<TableCell class="font-mono text-xs">{chapter.chapterNumber}</TableCell>
													<TableCell class="min-w-0">
														<div class="flex max-w-80 min-w-0 flex-col">
															<button
																type="button"
																class="block w-full truncate text-left text-sm font-medium hover:underline"
																onclick={() => (chapterDialogId = chapter.id)}
															>
																{chapter.title}
															</button>
															<div class="flex max-w-full min-w-0 items-center gap-1">
																<span
																	title={chapter.id}
																	class="min-w-0 truncate font-mono text-[10px] text-muted-foreground"
																>
																	{chapter.id}
																</span>
																{#if selectedBook && selectedVolume}
																	<Button
																		href={resolve(
																			`/books/${selectedBook.id}/${selectedVolume.id}?chapter=${chapter.id}` as '/'
																		)}
																		target="_blank"
																		rel="noreferrer"
																		variant="ghost"
																		size="icon-xs"
																		class="shrink-0 text-muted-foreground"
																		title={adminStrings.contentOpenChapterOnSiteTitle}
																		aria-label={`${adminStrings.contentOpenChapterOnSiteTitle}: ${chapter.title}`}
																	>
																		<ExternalLink class="h-3 w-3" />
																	</Button>
																{/if}
															</div>
														</div>
													</TableCell>
													<TableCell class="hidden font-mono text-xs sm:table-cell">
														{formatDuration(chapter.durationSeconds)}
													</TableCell>
													<TableCell class="hidden md:table-cell">
														{#if chapter.telegramPostUrl}
															<button
																type="button"
																class="inline-flex text-blue-500 hover:text-blue-600"
																aria-label={adminStrings.contentOpenTgPostAria}
																onclick={() => openExternal(chapter.telegramPostUrl)}
															>
																<MessageSquare class="h-4 w-4" />
															</button>
														{:else}
															<span class="text-xs text-muted-foreground">—</span>
														{/if}
													</TableCell>
													<TableCell class="hidden sm:table-cell">
														{#if chapterTracks.length > 0}
															<Badge variant="secondary" class="gap-1 text-[10px]">
																<Archive class="h-3 w-3" />
																{chapterTracks.length}
															</Badge>
														{:else}
															<span class="text-xs text-muted-foreground">—</span>
														{/if}
													</TableCell>
													<TableCell class="text-right">
														<div class="flex items-center justify-end gap-0.5">
															<Button
																onclick={() => playChapterAudio(chapter)}
																size="icon-sm"
																variant="ghost"
																title={adminStrings.contentListenAudioTitle}
																aria-label={adminStrings.contentListenAriaPrefix + chapter.title}
															>
																<Play class="h-3.5 w-3.5" />
															</Button>
															<Button
																size="icon-sm"
																variant="ghost"
																title={adminStrings.contentEditChapterTitle}
																aria-label={adminStrings.contentEditChapterAriaPrefix +
																	chapter.title}
																onclick={() => (chapterDialogId = chapter.id)}
															>
																<Pencil class="h-3.5 w-3.5" />
															</Button>
															<ConfirmDeleteForm
																id={chapter.id}
																action="?/chapterDelete"
																title={`${strings.common.delete} «${chapter.title}»?`}
																description={adminStrings.contentDeleteChapterDesc}
																requireConfirmation
																confirmationDescription={adminStrings.contentDeleteChapterModalDesc}
																checkboxName="deleteFiles"
																checkboxLabel={adminStrings.contentDeleteChapterFilesLabel}
																checkboxDescription={adminStrings.contentDeleteChapterFilesDesc}
																onDeleted={() => handleChapterDeleted(chapter.id)}
																onError={notifyError}
															/>
														</div>
													</TableCell>
												</TableRow>
											{/each}
										</TableBody>
									</Table>
									{#if data.chapterPagination.total > data.chapterPagination.pageSize}
										<div class="border-t border-border/50 px-4 py-1">
											<PaginationBar
												totalItems={data.chapterPagination.total}
												page={data.chapterPagination.page}
												pageSize={data.chapterPagination.pageSize}
												onPageChange={(nextPage) => goToContentPage('cpage', nextPage)}
											/>
										</div>
									{/if}
								{/if}
							</CardContent>
						</Card>
					{:else if activeTab === 'illustrations'}
						<Card class="border-border/50">
							<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
								<div class="space-y-2">
									<div>
										<CardTitle class="flex items-center gap-2 text-base">
											<ImageIcon class="h-4 w-4 text-primary" />
											{adminStrings.contentIllustrationsLabel}
										</CardTitle>
										<CardDescription class="mt-1 text-xs">
											{adminStrings.contentIllustrationsHelp}
										</CardDescription>
									</div>
									<div class="inline-flex rounded-lg bg-muted p-0.5">
										<Button
											type="button"
											size="sm"
											variant={illustrationSubTab === 'gallery' ? 'default' : 'ghost'}
											class="h-7 text-xs"
											onclick={() => (illustrationSubTab = 'gallery')}
										>
											Галерея тома
										</Button>
										<Button
											type="button"
											size="sm"
											variant={illustrationSubTab === 'timeline' ? 'default' : 'ghost'}
											class="h-7 text-xs"
											onclick={() => (illustrationSubTab = 'timeline')}
										>
											Таймлайн главы ({data.chapterMoments?.length ?? 0})
										</Button>
									</div>
								</div>
								{#if illustrationSubTab === 'gallery'}
									<div class="flex flex-wrap items-center justify-end gap-2">
										{#if illustrationBulkSaving}
											<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
												<Loader2 class="h-3 w-3 animate-spin" />
												{adminStrings.contentIllustrationUploading}
											</span>
										{:else}
											<p class="text-xs text-muted-foreground">
												{adminStrings.contentIllustrationDropHintSmall}
											</p>
										{/if}
										<Button
											size="sm"
											class="gap-1.5"
											disabled={illustrationBulkSaving}
											onclick={() => (illustrationBulkPickerOpen = true)}
										>
											<Upload class="h-3.5 w-3.5" />
											{adminStrings.contentImportR2Btn}
										</Button>
									</div>
								{/if}
							</CardHeader>
							<CardContent>
								{#if illustrationSubTab === 'timeline'}
									<ChapterTimelineStudio
										chapters={data.chapterOptions}
										volumeTracks={data.allVolumeTracks ?? []}
										audioVersions={data.audioVersions}
										illustrations={data.illustrations}
										moments={data.chapterMoments ?? []}
										onToast={(kind, text) =>
											kind === 'error' ? notifyError(text) : notify(kind, text)}
									/>
								{:else}
									<form
										bind:this={illustrationReorderForm}
										method="POST"
										action="?/illustrationReorder"
										use:enhance={moveEnhance}
										class="hidden"
									>
										<input type="hidden" name="volumeId" value={data.selectedVolume?.id ?? ''} />
										<input type="hidden" name="order" value={illustrationOrder} />
									</form>
									<div
										class="relative rounded-lg transition {illustrationFileDragActive
											? 'ring-2 ring-primary ring-offset-2'
											: ''}"
										role="region"
										aria-label={adminStrings.contentIllustrationDropAria}
										ondragenter={handleIllustrationFileDragEnter}
										ondragover={handleIllustrationFileDragOver}
										ondragleave={handleIllustrationFileDragLeave}
										ondrop={handleIllustrationFileDrop}
									>
										{#if illustrationFileDragActive}
											<div
												class="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-primary bg-background/85 p-6 text-center backdrop-blur-sm"
											>
												<ImagePlus class="h-6 w-6 text-primary" />
												<p class="text-sm font-medium">
													{adminStrings.contentIllustrationDropActive}
												</p>
												<p class="text-xs text-muted-foreground">
													{adminStrings.contentIllustrationDropFormats}
												</p>
											</div>
										{/if}
										{#if data.illustrations.length === 0}
											<div class="flex flex-col items-center gap-1 py-12 text-center">
												<ImageIcon class="h-8 w-8 text-muted-foreground" />
												<p class="text-sm font-medium">{adminStrings.contentNoIllustrationsYet}</p>
												<p class="text-xs text-muted-foreground">
													{adminStrings.contentNoIllustrationsHint}
												</p>
												<Button
													size="sm"
													class="mt-2 gap-1.5"
													disabled={illustrationBulkSaving}
													onclick={() => (illustrationBulkPickerOpen = true)}
												>
													<Upload class="h-4 w-4" />
													{adminStrings.contentImportR2Btn}
												</Button>
											</div>
										{:else}
											<div
												bind:this={illustrationGrid}
												class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
												role="list"
												ondragover={handleIllustrationDragOver}
												ondrop={(event) => void handleIllustrationDrop(event)}
											>
												{#each orderedIllustrations as illustration (illustration.id)}
													{@const timing = illustrationTimingsById.get(illustration.id)}
													<div
														role="listitem"
														aria-label={illustration.caption ||
															adminStrings.contentIllustrationFallback}
														data-illustration-id={illustration.id}
														data-movable={timing ? 'false' : 'true'}
														class="overflow-hidden rounded-lg border border-border/50 transition {timing
															? 'border-primary/20'
															: 'cursor-grab active:cursor-grabbing'} {illustrationDragId ===
														illustration.id
															? 'opacity-50'
															: ''} {!timing &&
														illustrationDropIndex ===
															draggableIllustrations.findIndex(
																(item) => item.id === illustration.id
															)
															? 'ring-2 ring-primary ring-offset-2'
															: ''}"
														draggable={!timing}
														ondragstart={(event) => startIllustrationDrag(event, illustration)}
														ondragend={endIllustrationDrag}
													>
														<div class="flex items-center justify-between gap-2 px-2 pt-2">
															{#if !timing}
																<!-- A <button> never starts a native HTML5 drag in Chrome, so the
														grip is a plain element; keyboard users set the order in the dialog. -->
																<span
																	class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
																	draggable="true"
																	title={adminStrings.contentDragActionTitle}
																	aria-hidden="true"
																	ondragstart={(event) =>
																		startIllustrationDrag(event, illustration)}
																	ondragend={endIllustrationDrag}
																>
																	<GripVertical class="h-3.5 w-3.5" />
																</span>
															{:else}
																<span class="text-xs text-muted-foreground"
																	>{adminStrings.contentAutoByTiming}</span
																>
															{/if}
															<span class="font-mono text-[10px] text-muted-foreground"
																>№ {illustration.sortOrder}</span
															>
														</div>
														<!-- role=button instead of <button>: form controls swallow the native
												drag, and the card image is the largest grab area. -->
														<div
															role="button"
															tabindex="0"
															class="block aspect-4/3 w-full cursor-pointer bg-muted"
															aria-label={adminStrings.contentOpenIllustrationAriaPrefix +
																(illustration.caption ?? '')}
															onclick={() =>
																openMedia(
																	illustration.imageUrl,
																	illustration.caption || adminStrings.contentIllustrationFallback
																)}
															onkeydown={(event) => {
																if (event.key === 'Enter' || event.key === ' ') {
																	event.preventDefault();
																	openMedia(
																		illustration.imageUrl,
																		illustration.caption || adminStrings.contentIllustrationFallback
																	);
																}
															}}
														>
															<BlurhashImage
																src={illustration.imageUrl}
																alt={illustration.caption ??
																	adminStrings.contentIllustrationFallback}
																class="h-full w-full object-cover"
																loading="lazy"
																blurhash={illustration.blurhash}
															/>
														</div>
														<div class="space-y-1.5 p-2">
															<p class="truncate text-xs font-medium">
																{illustration.caption || adminStrings.contentNoCaption}
															</p>
															{#if timing}
																<p
																	class="truncate text-[10px] text-primary"
																	title={timing.chapterTitle}
																>
																	{adminStrings.timingEditorChapterPrefix}{timing.chapterNumber} · {formatDuration(
																		timing.showAtSeconds
																	)}
																</p>
																<p class="text-xs text-muted-foreground">
																	{adminStrings.contentAutoByTiming}
																</p>
															{:else}
																<p class="flex items-center gap-1 text-xs text-muted-foreground">
																	<GripVertical class="h-3 w-3" />
																	{adminStrings.contentNoTimecodeDrag}
																</p>
															{/if}
															<div class="flex items-center justify-end gap-0.5">
																<Button
																	size="icon-xs"
																	variant="ghost"
																	title={strings.common.edit}
																	aria-label={adminStrings.contentEditIllustrationAria}
																	onclick={() => (illustrationDialog = { illustration })}
																>
																	<Pencil class="h-3 w-3" />
																</Button>
																<ConfirmDeleteForm
																	id={illustration.id}
																	action="?/illustrationDelete"
																	title={adminStrings.contentDeleteIllustrationTitle}
																	description={adminStrings.contentDeleteIllustrationDesc}
																	onDeleted={() => handleIllustrationDeleted(illustration.id)}
																	onError={notifyError}
																/>
															</div>
														</div>
													</div>
												{/each}
											</div>
											{#if data.illustrationPagination.total > data.illustrationPagination.pageSize}
												<div class="mt-4 border-t border-border/50 pt-2">
													<PaginationBar
														totalItems={data.illustrationPagination.total}
														page={data.illustrationPagination.page}
														pageSize={data.illustrationPagination.pageSize}
														onPageChange={(nextPage) => goToContentPage('ipage', nextPage)}
													/>
												</div>
											{/if}
										{/if}
									</div>
								{/if}
							</CardContent>
						</Card>
					{:else}
						<Card class="border-border/50">
							<CardHeader class="pb-3">
								<CardTitle class="flex items-center gap-2 text-base">
									<Layers class="h-4 w-4 text-primary" />
									{adminStrings.contentVolumeDataTitle}
								</CardTitle>
								<CardDescription class="mt-1 text-xs">
									{adminStrings.contentVolumeDataDescPrefix}<span class="font-mono"
										>{selectedVolume.id}</span
									>
								</CardDescription>
							</CardHeader>
							<CardContent>
								{#if selectedBook}
									{#key selectedVolume.id}
										<VolumeForm
											bookId={selectedBook.id}
											volume={selectedVolume}
											onSaved={handleVolumeInlineSaved}
											onDeleted={handleVolumeDeleted}
										/>
									{/key}
								{/if}
							</CardContent>
						</Card>
					{/if}
				</div>
			{:else if selectedBook && data.volumes.length > 0}
				<Card class="border-border/50">
					<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
						<Layers class="h-9 w-9 text-muted-foreground" />
						<p class="text-sm font-medium">{adminStrings.contentSelectVolumeTitle}</p>
						<p class="max-w-sm text-xs text-muted-foreground">
							{adminStrings.contentSelectVolumeHintPrefix}{selectedBook.title}{adminStrings.contentSelectVolumeHintSuffix}
						</p>
						<Button size="sm" class="mt-2 gap-1.5" onclick={() => (volumeDialogOpen = true)}>
							<Plus class="h-4 w-4" />
							{adminStrings.volumeCreateBtn}
						</Button>
					</CardContent>
				</Card>
			{/if}
		{/if}
	{/if}
</div>

{#if bookDialog}
	<BookDialog
		book={bookDialog.book}
		onClose={() => (bookDialog = null)}
		onSaved={handleBookSaved}
	/>
{/if}

{#if volumeDialogOpen && selectedBook}
	<VolumeCreateDialog
		bookId={selectedBook.id}
		bookTitle={selectedBook.title}
		onClose={() => (volumeDialogOpen = false)}
		onSaved={handleVolumeCreated}
	/>
{/if}

{#if chapterDialogId && selectedVolume}
	{#if chapterDialogId === 'new' || chapterDialogChapter}
		{@const selectedVolumeLabel = formatVolumeLabel(selectedVolume)}
		<ChapterDialog
			chapter={chapterDialogChapter}
			bookId={selectedBook?.id ?? ''}
			bookTitle={selectedBook?.title ?? ''}
			volumeId={selectedVolume.id}
			volumeLabel={selectedVolumeLabel}
			volumeName={selectedVolume.title}
			volumeTitle={(selectedBook?.title ?? '') + ' · ' + selectedVolumeLabel}
			tracks={chapterDialogChapter ? (tracksByChapter[chapterDialogChapter.id] ?? []) : []}
			audioVersions={data.audioVersions}
			chapters={data.chapterOptions}
			onClose={() => (chapterDialogId = null)}
			onSaved={handleChapterSaved}
			onToast={notify}
		/>
	{/if}
{/if}

{#if driveImportOpen && selectedVolume}
	<DriveImportDialog
		volumeId={selectedVolume.id}
		volumeTitle={(selectedBook?.title ?? '') + ' · ' + selectedVolume.title}
		existingChapters={data.chapterOptions}
		audioMaxBytes={data.uploadSettings.audioMaxBytes}
		onClose={() => (driveImportOpen = false)}
		onImported={async () => {
			await invalidateAll();
		}}
		onToast={notify}
	/>
{/if}

{#if illustrationDialog && selectedVolume}
	{@const dialogIllustrationId = illustrationDialog.illustration?.id ?? ''}
	<IllustrationDialog
		illustration={illustrationDialog.illustration}
		volumeId={selectedVolume.id}
		nextSortOrder={nextIllustrationSort}
		chapters={data.chapterOptions}
		timings={illustrationDialog.illustration
			? data.chapterIllustrationTimings
					.filter((timing) => timing.illustrationId === dialogIllustrationId)
					.map((timing) => ({
						chapterId: timing.chapterId,
						showAtSeconds: timing.showAtSeconds
					}))
			: []}
		onClose={closeIllustrationDialog}
		onSaved={handleIllustrationSaved}
		onToast={notify}
	/>
{/if}

<MediaLightbox bind:open={mediaOpen} src={mediaSrc} title={mediaTitle} kind={mediaKind} />

<style>
	/* The admin layout hides horizontal scrollbars by default; the volume strip opts
	   back in so long book lists remain scrollable with a visible thumb. */
	@supports not selector(::-webkit-scrollbar) {
		:global(.admin-root .admin-scrollbar-visible) {
			scrollbar-width: thin;
			scrollbar-color: color-mix(in oklch, var(--color-muted-foreground) 40%, transparent)
				transparent;
		}
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar) {
		display: block;
		height: 8px;
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar-track) {
		border-radius: 9999px;
		background: color-mix(in oklch, var(--muted) 60%, transparent);
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar-thumb) {
		border-radius: 9999px;
		background: color-mix(in oklch, var(--color-muted-foreground) 40%, transparent);
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar-thumb:hover) {
		background: color-mix(in oklch, var(--color-muted-foreground) 60%, transparent);
	}
</style>
