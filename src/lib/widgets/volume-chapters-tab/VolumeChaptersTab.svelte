<script lang="ts">
	import { onMount } from 'svelte';
	import { audioStore } from '$lib/features/audio-player';
	import {
		db,
		type OfflineChapter,
		type OfflineProgress,
		type OfflineVolume,
		type OfflineChapterLike
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { useSession } from '$lib/features/client';
	import { likeService } from '$lib/features/services';
	import { playChapter } from '$lib/features/services';
	import { loadVolumeStats } from '$lib/features/services';
	import GuestAuthModal from '$lib/features/auth/ui/GuestAuthModal.svelte';
	import { audioVersionKey } from '$lib/entities/audio';
	import { strings } from '$lib/shared/constants';
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';
	import { useDownloads } from '$lib/features/downloads';
	import ChapterCommentsDrawer from '$lib/features/comments/ui/ChapterCommentsDrawer.svelte';
	import {
		ChapterList,
		ChapterListLoading,
		type ChapterAudioVersion,
		type ChapterVersionLike,
		type ServerChapterProgress,
		type ChapterRowModel,
		buildChapterDisplayOrder,
		chapterPartIndex,
		buildVersionTrackMap,
		buildProgressMap,
		buildLikedChapterIds,
		buildVersionLikeCountMap,
		resolveChapterLikeCount,
		buildSelectedVersionTracks,
		resolvePlaybackDuration,
		resolveChapterStartTime,
		seekRatio,
		isChapterCurrent,
		buildChapterRowModel
	} from '$lib/features/volume/ui/chapter-parts';

	interface Props {
		volume: OfflineVolume | undefined;
		chapters: OfflineChapter[];
		bookId: string;
		isLoading?: boolean;
		selectedVersionId?: string;
		chapterVersions?: ChapterAudioVersion[];
		chapterVersionLikes?: ChapterVersionLike[];
		serverProgress?: ServerChapterProgress[];
	}

	let {
		volume,
		chapters,
		bookId,
		isLoading = false,
		selectedVersionId = 'default',
		chapterVersions = [],
		chapterVersionLikes = [],
		serverProgress = []
	}: Props = $props();

	const activeVersionId = $derived(selectedVersionId || 'default');
	const isDefaultVersion = $derived(activeVersionId === 'default');
	const versionTrackMap = $derived(buildVersionTrackMap(chapterVersions, activeVersionId));

	function versionTrackFor(chapterId: string): ChapterAudioVersion | undefined {
		return isDefaultVersion ? undefined : versionTrackMap.get(chapterId);
	}

	const chapterOrder = $derived.by(() => buildChapterDisplayOrder(chapters));
	const displayChapters = $derived(chapterOrder.displayChapters);

	function isChapterAvailable(chapter: OfflineChapter): boolean {
		return isDefaultVersion || !!versionTrackFor(chapter.id);
	}

	const downloads = useDownloads();
	let isOnline = $state(typeof navigator === 'undefined' ? true : navigator.onLine);

	onMount(() => {
		const sync = () => (isOnline = navigator.onLine);
		sync();
		window.addEventListener('online', sync);
		window.addEventListener('offline', sync);
		return () => {
			window.removeEventListener('online', sync);
			window.removeEventListener('offline', sync);
		};
	});

	function isChapterPlayable(chapter: OfflineChapter): boolean {
		if (!isChapterAvailable(chapter)) return false;
		if (isOnline) return true;
		return downloads.isDownloaded(audioVersionKey(chapter.id, activeVersionId));
	}

	let remoteLikeCounts = $state<Record<string, number>>({});

	$effect(() => {
		const volumeId = volume?.id;
		if (!volumeId) return;
		let cancelled = false;
		const load = async (options: { force?: boolean; maxAgeMs?: number } = {}) => {
			const data = await loadVolumeStats(volumeId, options);
			if (!cancelled && data?.chapterLikes) remoteLikeCounts = data.chapterLikes;
		};
		void load();
		const refresh = () => {
			if (typeof navigator === 'undefined' || navigator.onLine) void load();
		};
		window.addEventListener('focus', refresh);
		window.addEventListener('online', refresh);
		// Reuse in-flight or just-loaded stats on initial page mount, while still
		// refreshing after background/focus user sync.
		const refreshAfterSync = () => void load({ maxAgeMs: 5_000 });
		window.addEventListener('hedgehog:user-data-synced', refreshAfterSync);
		return () => {
			cancelled = true;
			window.removeEventListener('focus', refresh);
			window.removeEventListener('online', refresh);
			window.removeEventListener('hedgehog:user-data-synced', refreshAfterSync);
		};
	});

	const versionLikesMap = $derived(buildVersionLikeCountMap(chapterVersionLikes));
	let likeCountOverrides = $state<Record<string, number>>({});

	const session = useSession();
	let isGuestModalOpen = $state(false);

	// Load saved progress for all chapters
	const progressQuery = useDexie(
		() => db.progress.toArray(),
		() => [] as OfflineProgress[],
		() => []
	);

	const progressMap = $derived.by(() => buildProgressMap(serverProgress, progressQuery.data));

	// Load liked chapters from Dexie
	const chapterLikesQuery = useDexie(
		() => db.chapterLikes.toArray(),
		() => [] as OfflineChapterLike[],
		() => []
	);

	const likedChapterIds = $derived(buildLikedChapterIds(chapterLikesQuery.data));

	async function handleToggleChapterLike(e: MouseEvent, chapter: OfflineChapter) {
		e.stopPropagation();
		if (!session.user) {
			isGuestModalOpen = true;
			return;
		}
		const key = audioVersionKey(chapter.id, activeVersionId);
		const baseCount = resolveChapterLikeCount(
			chapter,
			activeVersionId,
			likeCountOverrides,
			remoteLikeCounts,
			versionLikesMap
		);
		const result = await likeService.toggleChapterLike(chapter.id, baseCount, activeVersionId);
		likeCountOverrides[key] = result.likesCount;
		window.dispatchEvent(
			new CustomEvent('hedgehog:chapter-like-changed', {
				detail: {
					volumeId: volume?.id,
					chapterId: chapter.id,
					versionId: activeVersionId,
					liked: result.liked
				}
			})
		);
	}

	let selectedChapterForComments = $state<OfflineChapter | null>(null);
	let selectedChapterTelegramUrl = $state<string | null>(null);
	let isCommentsDrawerOpen = $state(false);
	let seekingChapterId = $state<string | null>(null);

	const rows = $derived.by<ChapterRowModel[]>(() => {
		const track = audioStore.currentTrack;
		return displayChapters.map((chapter) => {
			const key = audioVersionKey(chapter.id, activeVersionId);
			return buildChapterRowModel({
				chapter,
				versionTrack: versionTrackFor(chapter.id),
				activeVersionId,
				partIndex: chapterPartIndex(chapter, chapterOrder.childrenByParent),
				isDefaultVersion,
				isPlayable: isChapterPlayable(chapter),
				saved: progressMap.get(key),
				liked: likedChapterIds.has(key),
				likeCount: resolveChapterLikeCount(
					chapter,
					activeVersionId,
					likeCountOverrides,
					remoteLikeCounts,
					versionLikesMap
				),
				playback: {
					isCurrent: isChapterCurrent(track, chapter.id, activeVersionId),
					isPlaying: audioStore.isPlaying,
					isLoading: audioStore.isLoading || audioStore.isBuffering,
					currentTime: audioStore.currentTime,
					duration: audioStore.duration
				}
			});
		});
	});

	async function handlePlayChapter(chapter: OfflineChapter) {
		if (!isChapterPlayable(chapter)) return;

		// Keep full ordered chapter list (including uncached next chapters in offline mode)
		// so auto-advance stops cleanly on the next missing chapter instead of skipping ahead.
		const tracks = buildSelectedVersionTracks({
			displayChapters,
			activeVersionId,
			isDefaultVersion,
			versionTrackFor,
			volume,
			bookId
		});
		if (!tracks.some((track) => track.id === chapter.id)) return;

		const savedProgress = progressMap.get(audioVersionKey(chapter.id, activeVersionId));
		const startTime = resolveChapterStartTime(savedProgress);

		await playChapter({
			chapterId: chapter.id,
			versionId: activeVersionId,
			position: startTime,
			chapter,
			volume,
			tracks,
			toggleCurrent: true
		});
	}

	function seekAtClientX(clientX: number, row: HTMLElement, chapter: OfflineChapter) {
		const rect = row.getBoundingClientRect();
		const ratio = seekRatio(clientX, rect.left, rect.width);
		const duration = resolvePlaybackDuration(
			chapter.durationSeconds,
			versionTrackFor(chapter.id)?.durationSeconds,
			audioStore.duration
		);
		audioStore.seek(ratio * duration);
	}

	function handleChapterPointerDown(e: PointerEvent, chapter: OfflineChapter) {
		if (e.button !== 0) return;
		const target = e.target as HTMLElement;
		if (target.closest('button, a, input, textarea, select')) return;
		if (!isChapterPlayable(chapter)) return;
		const currentVersion = audioStore.currentTrack?.versionId ?? 'default';
		if (audioStore.currentTrack?.id !== chapter.id || currentVersion !== activeVersionId) return;

		e.preventDefault();
		seekingChapterId = chapter.id;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		seekAtClientX(e.clientX, e.currentTarget as HTMLElement, chapter);
	}

	function handleChapterPointerMove(e: PointerEvent, chapter: OfflineChapter) {
		if (seekingChapterId !== chapter.id) return;
		seekAtClientX(e.clientX, e.currentTarget as HTMLElement, chapter);
	}

	function handleChapterPointerUp(e: PointerEvent, chapter: OfflineChapter) {
		if (seekingChapterId !== chapter.id) return;
		seekingChapterId = null;
		const row = e.currentTarget as HTMLElement;
		if (row.hasPointerCapture(e.pointerId)) row.releasePointerCapture(e.pointerId);
	}

	function handleChapterRowClick(e: MouseEvent, chapter: OfflineChapter) {
		if (!isChapterPlayable(chapter)) return;
		const isCurrent = isChapterCurrent(audioStore.currentTrack, chapter.id, activeVersionId);

		if (!isCurrent) {
			handlePlayChapter(chapter);
			return;
		}

		// When already playing: secondary click on empty row area seeks chapter timeline
		const row = e.currentTarget as HTMLElement;
		const rect = row.getBoundingClientRect();
		const ratio = seekRatio(e.clientX, rect.left, rect.width);
		const duration = resolvePlaybackDuration(
			chapter.durationSeconds,
			versionTrackFor(chapter.id)?.durationSeconds,
			audioStore.duration
		);
		audioStore.seek(ratio * duration);
	}

	function openComments(e: MouseEvent, chapter: OfflineChapter) {
		e.stopPropagation();
		selectedChapterForComments = chapter;
		selectedChapterTelegramUrl = isDefaultVersion
			? (chapter.telegramPostUrl ?? null)
			: (versionTrackFor(chapter.id)?.telegramPostUrl ?? null);
		isCommentsDrawerOpen = true;
	}
</script>

<div
	class="overflow-hidden rounded-2xl border border-border/60 bg-card text-card-foreground shadow-sm"
	data-guide="volume-chapters"
>
	{#if isLoading}
		<ChapterListLoading />
	{:else if chapters.length === 0}
		<Empty>
			<EmptyDescription>{strings.volume.chaptersEmptyOrLoading}</EmptyDescription>
		</Empty>
	{:else}
		<ChapterList
			{rows}
			onplay={handlePlayChapter}
			onlike={handleToggleChapterLike}
			oncomments={openComments}
			onrowclick={handleChapterRowClick}
			onpointerdown={handleChapterPointerDown}
			onpointermove={handleChapterPointerMove}
			onpointerup={handleChapterPointerUp}
			onpointercancel={handleChapterPointerUp}
		/>
	{/if}
</div>

<!-- Telegram comments drawer for selected chapter -->
<ChapterCommentsDrawer
	bind:open={isCommentsDrawerOpen}
	chapter={selectedChapterForComments}
	telegramPostUrl={selectedChapterTelegramUrl}
	volumeTitle={volume?.title}
/>

<!-- Guest authorization modal on like attempt -->
<GuestAuthModal bind:open={isGuestModalOpen} />
