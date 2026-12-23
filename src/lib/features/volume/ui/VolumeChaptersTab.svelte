<script lang="ts">
	import { onMount } from 'svelte';
	import { audioStore } from '$lib/features/audio-player/model/audio-store.svelte';
	import {
		db,
		type OfflineChapter,
		type OfflineProgress,
		type OfflineVolume,
		type OfflineChapterLike
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db/useLiveQuery.svelte';
	import { useSession } from '$lib/features/client/session.svelte';
	import { likeService } from '$lib/features/services/likeService';
	import { playChapter } from '$lib/features/services/playChapter';
	import { loadVolumeStats } from '$lib/features/services/volumeStats';
	import GuestAuthModal from '$lib/features/auth/ui/GuestAuthModal.svelte';
	import type { Track } from '$lib/entities/audio';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { formatStatNumber } from '$lib/shared/lib/utils';
	import { audioVersionKey, isBroadcastProgressKey } from '$lib/entities/audio';
	import DownloadButton from '$lib/features/downloads/ui/Download.svelte';
	import { useDownloads } from '$lib/features/downloads/model/downloadManager.svelte';
	import ChapterCommentsDrawer from '$lib/features/comments/ui/ChapterCommentsDrawer.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { strings } from '$lib/shared/constants';
	import { Play, Pause, Loader2, MessageSquare, Check, Heart } from '@lucide/svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

	interface ChapterAudioVersion {
		id: string;
		chapterId: string;
		versionId: string;
		title: string;
		audioUrl: string;
		durationSeconds: number;
		audioSizeBytes?: number | null;
		telegramPostUrl?: string | null;
		chapterStart: number;
		chapterEnd: number;
	}

	interface Props {
		volume: OfflineVolume | undefined;
		chapters: OfflineChapter[];
		bookId: string;
		isLoading?: boolean;
		selectedVersionId?: string;
		chapterVersions?: ChapterAudioVersion[];
		chapterVersionLikes?: Array<{ chapterId: string; versionId: string; count: number }>;
		serverProgress?: Array<{
			chapterId: string;
			versionId: string;
			progressSeconds: number;
			isCompleted: boolean | null;
			updatedAt: Date | string | null;
		}>;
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
	const versionTracks = $derived(
		chapterVersions.filter((version) => version.versionId === activeVersionId)
	);
	const versionTrackMap = $derived(
		new Map(versionTracks.map((version) => [version.chapterId, version]))
	);

	function versionTrackFor(chapterId: string): ChapterAudioVersion | undefined {
		return isDefaultVersion ? undefined : versionTrackMap.get(chapterId);
	}

	const childrenByParent = $derived.by(() => {
		const map = new SvelteMap<string, OfflineChapter[]>();
		for (const chapter of chapters) {
			const parentId = chapter.parentChapterId;
			if (!parentId) continue;
			const list = map.get(parentId);
			if (list) list.push(chapter);
			else map.set(parentId, [chapter]);
		}
		for (const list of map.values())
			list.sort((a, b) => (a.partOrder ?? a.chapterNumber) - (b.partOrder ?? b.chapterNumber));
		return map;
	});

	function partNumber(chapter: OfflineChapter): number {
		if (!chapter.parentChapterId) {
			return (childrenByParent.get(chapter.id)?.length ?? 0) > 0 ? (chapter.partOrder ?? 1) : 0;
		}
		return chapter.partOrder ?? 2;
	}

	const displayChapters = $derived.by(() => {
		const ids = new Set(chapters.map((chapter) => chapter.id));
		const roots = chapters.filter(
			(chapter) => !chapter.parentChapterId || !ids.has(chapter.parentChapterId)
		);
		const result: OfflineChapter[] = [];
		for (const root of roots) {
			result.push(root, ...(childrenByParent.get(root.id) ?? []));
		}
		return result;
	});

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

	const versionLikesMap = $derived(
		new Map(
			chapterVersionLikes.map((item) => [
				audioVersionKey(item.chapterId, item.versionId),
				item.count
			])
		)
	);
	let likeCountOverrides = $state<Record<string, number>>({});

	const session = useSession();
	let isGuestModalOpen = $state(false);

	// Load saved progress for all chapters
	const progressQuery = useDexie(
		() => db.progress.toArray(),
		() => [] as OfflineProgress[],
		() => []
	);

	const progressMap = $derived.by(() => {
		const map = new SvelteMap<string, OfflineProgress>();
		for (const p of serverProgress) {
			const key = audioVersionKey(p.chapterId, p.versionId);
			map.set(key, {
				chapterId: key,
				baseChapterId: p.chapterId,
				versionId: p.versionId,
				progressSeconds: p.progressSeconds,
				isCompleted: Boolean(p.isCompleted),
				updatedAt: p.updatedAt ? new Date(p.updatedAt).getTime() : 0
			});
		}
		for (const p of progressQuery.data) {
			if (p.broadcastId || isBroadcastProgressKey(p.chapterId)) continue;
			const current = map.get(p.chapterId);
			if (!current || (p.updatedAt ?? 0) >= (current.updatedAt ?? 0)) map.set(p.chapterId, p);
		}
		return map;
	});

	// Load liked chapters from Dexie
	const chapterLikesQuery = useDexie(
		() => db.chapterLikes.toArray(),
		() => [] as OfflineChapterLike[],
		() => []
	);

	const likedChapterIds = $derived.by(() => {
		const set = new SvelteSet<string>();
		for (const l of chapterLikesQuery.data) {
			set.add(l.chapterId);
		}
		return set;
	});

	async function handleToggleChapterLike(e: MouseEvent, chapter: OfflineChapter) {
		e.stopPropagation();
		if (!session.user) {
			isGuestModalOpen = true;
			return;
		}
		const key = audioVersionKey(chapter.id, activeVersionId);
		const baseCount =
			likeCountOverrides[key] ??
			remoteLikeCounts[audioVersionKey(chapter.id, activeVersionId)] ??
			versionLikesMap.get(key) ??
			(activeVersionId === 'default' ? chapter.likesCount : 0);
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

	function likesFor(chapter: OfflineChapter): number {
		const key = audioVersionKey(chapter.id, activeVersionId);
		return (
			likeCountOverrides[key] ??
			remoteLikeCounts[audioVersionKey(chapter.id, activeVersionId)] ??
			versionLikesMap.get(key) ??
			(activeVersionId === 'default' ? chapter.likesCount : 0)
		);
	}

	let selectedChapterForComments = $state<OfflineChapter | null>(null);
	let selectedChapterTelegramUrl = $state<string | null>(null);
	let isCommentsDrawerOpen = $state(false);
	let seekingChapterId = $state<string | null>(null);

	function buildSelectedVersionTracks(): Track[] {
		if (isDefaultVersion) {
			return displayChapters.map((chapter) => ({
				id: chapter.id,
				url: chapter.audioUrl,
				title: chapter.title,
				duration: chapter.durationSeconds,
				versionId: 'default',
				artwork: volume?.coverUrl,
				blurhash: volume?.blurhash,
				album: volume?.title,
				volumeId: volume?.id,
				bookId
			}));
		}

		return displayChapters.flatMap((chapter) => {
			const version = versionTrackFor(chapter.id);
			if (!version) return [];
			return [
				{
					id: chapter.id,
					url: version.audioUrl,
					title: version.title || chapter.title,
					duration: version.durationSeconds,
					versionId: activeVersionId,
					artwork: volume?.coverUrl,
					blurhash: volume?.blurhash,
					album: volume?.title,
					volumeId: volume?.id,
					bookId
				}
			];
		});
	}

	async function handlePlayChapter(chapter: OfflineChapter) {
		if (!isChapterPlayable(chapter)) return;

		// Keep full ordered chapter list (including uncached next chapters in offline mode)
		// so auto-advance stops cleanly on the next missing chapter instead of skipping ahead.
		const tracks = buildSelectedVersionTracks();
		if (!tracks.some((track) => track.id === chapter.id)) return;

		const savedProgress = progressMap.get(audioVersionKey(chapter.id, activeVersionId));
		const startTime =
			savedProgress && !savedProgress.isCompleted && savedProgress.progressSeconds > 0
				? savedProgress.progressSeconds
				: 0;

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
		const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
		const duration =
			audioStore.duration ||
			versionTrackFor(chapter.id)?.durationSeconds ||
			chapter.durationSeconds ||
			0;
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
		const currentVersion = audioStore.currentTrack?.versionId ?? 'default';
		const isCurrent =
			audioStore.currentTrack?.id === chapter.id &&
			currentVersion === activeVersionId &&
			!audioStore.currentTrack.broadcastId;

		if (!isCurrent) {
			handlePlayChapter(chapter);
			return;
		}

		// When already playing: secondary click on empty row area seeks chapter timeline
		const row = e.currentTarget as HTMLElement;
		const rect = row.getBoundingClientRect();
		const clickX = e.clientX - rect.left;
		const ratio = Math.max(0, Math.min(1, clickX / rect.width));

		const duration =
			audioStore.duration ||
			versionTrackFor(chapter.id)?.durationSeconds ||
			chapter.durationSeconds ||
			0;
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
>
	{#if isLoading}
		<ul class="divide-y divide-border/40">
			{#each Array.from({ length: 5 }, (_, k) => k) as idx (idx)}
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
	{:else if chapters.length === 0}
		<div class="p-10 text-center">
			<p class="text-sm text-muted-foreground">{strings.volume.chaptersEmptyOrLoading}</p>
		</div>
	{:else}
		<ul class="divide-y divide-border/40">
			{#each displayChapters as chapter (chapter.id)}
				{@const versionTrack = versionTrackFor(chapter.id)}
				{@const partIndex = partNumber(chapter)}
				{@const isAvailable = isDefaultVersion || !!versionTrack}
				{@const isPlayable = isChapterPlayable(chapter)}
				{@const currentVersion = audioStore.currentTrack?.versionId ?? 'default'}
				{@const isCurrent =
					audioStore.currentTrack?.id === chapter.id &&
					currentVersion === activeVersionId &&
					!audioStore.currentTrack.broadcastId}
				{@const isPlaying = isCurrent && audioStore.isPlaying}
				{@const isLoading = isCurrent && (audioStore.isLoading || audioStore.isBuffering)}
				{@const saved = progressMap.get(audioVersionKey(chapter.id, activeVersionId))}
				{@const currentTrackTime = isCurrent
					? audioStore.currentTime
					: (saved?.progressSeconds ?? 0)}
				{@const effectiveDuration = isCurrent
					? audioStore.duration || versionTrack?.durationSeconds || chapter.durationSeconds
					: versionTrack?.durationSeconds || chapter.durationSeconds}
				{@const displayTitle = versionTrack?.title || chapter.title}
				{@const progressPercent =
					effectiveDuration > 0
						? Math.min(100, Math.max(0, (currentTrackTime / effectiveDuration) * 100))
						: 0}

				<li class="relative" id={`chapter-${chapter.id}`}>
					<!--
						Pointer-only seek surface. Keyboard/AT users operate the real <button>
						controls inside (play, like, comments, download); a button role here made
						every inner control nested-interactive (axe: nested-interactive).
					-->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<div
						onclick={(e) => handleChapterRowClick(e, chapter)}
						onpointerdown={(e) => handleChapterPointerDown(e, chapter)}
						onpointermove={(e) => handleChapterPointerMove(e, chapter)}
						onpointerup={(e) => handleChapterPointerUp(e, chapter)}
						onpointercancel={(e) => handleChapterPointerUp(e, chapter)}
						class="group relative flex touch-pan-y flex-col gap-1 p-3.5 transition-colors select-none sm:flex-row sm:items-center sm:justify-between {isCurrent
							? 'bg-primary/5'
							: isPlayable
								? 'cursor-pointer hover:bg-muted/30'
								: 'cursor-not-allowed opacity-50 grayscale'}"
					>
						<!-- Row fill is the chapter progress; the whole row remains the seek target. -->
						{#if isPlayable && progressPercent > 0}
							<div
								class="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150 {isCurrent
									? 'bg-primary/10'
									: 'bg-primary/5'}"
								style="width: {progressPercent}%;"
							></div>
						{/if}

						<!-- Left section: play button, number, title, progress -->
						<div class="relative z-10 flex min-w-0 flex-1 items-center gap-3.5">
							<!-- Play / Pause Button -->
							<button
								type="button"
								disabled={!isPlayable}
								onclick={(e) => {
									e.stopPropagation();
									handlePlayChapter(chapter);
								}}
								class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-200 sm:h-9 sm:w-9 {isCurrent
									? 'scale-105 bg-primary text-primary-foreground shadow-sm'
									: isAvailable
										? 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground'
										: 'bg-muted text-muted-foreground'}"
								aria-label={isPlaying
									? strings.volume.pauseChapterAria(chapter.chapterNumber, chapter.title)
									: strings.volume.playChapterAria(chapter.chapterNumber, chapter.title)}
							>
								{#if isLoading}
									<Loader2 class="h-4 w-4 animate-spin group-hover:hidden" />
									{#if isPlaying}
										<Pause class="hidden h-4 w-4 fill-current group-hover:block" />
									{:else}
										<Play class="ml-0.5 hidden h-4 w-4 fill-current group-hover:block" />
									{/if}
								{:else if isPlaying}
									<Pause class="h-4 w-4 fill-current" />
								{:else if isCurrent}
									<Play class="ml-0.5 h-4 w-4 fill-current" />
								{:else}
									<span class="group-hover:hidden">{chapter.chapterNumber}</span>
									<Play class="ml-0.5 hidden h-4 w-4 fill-current group-hover:block" />
								{/if}
							</button>

							<!-- Chapter title and progress status -->
							<div class="min-w-0 flex-1 pr-2">
								<h2
									class="line-clamp-2 text-sm leading-snug font-medium transition-colors {isCurrent
										? 'font-bold text-primary'
										: 'text-foreground'}"
								>
									{displayTitle}
									{#if partIndex > 0}
										<span
											class="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
										>
											{strings.volume.partLabel(partIndex)}
										</span>
									{/if}
									{#if !isAvailable}
										<span
											class="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
										>
											{strings.volume.noNewVoiceover}
										</span>
									{:else if !isPlayable}
										<span
											class="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
										>
											{strings.volume.notDownloadedBadge}
										</span>
									{/if}
								</h2>

								<div class="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
									{#if !isAvailable}
										<span>{formatDuration(chapter.durationSeconds)}</span>
									{:else if isCurrent}
										<span class="font-mono font-semibold text-primary">
											{formatDuration(audioStore.currentTime)} / {formatDuration(effectiveDuration)}
										</span>
									{:else if saved?.isCompleted}
										<span
											class="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400"
										>
											<Check class="h-3 w-3" />
											<span>{strings.volume.completedLabel}</span>
										</span>
									{:else if saved && saved.progressSeconds > 0}
										<span class="font-mono">
											{formatDuration(saved.progressSeconds)} / {formatDuration(effectiveDuration)}
										</span>
									{:else}
										<span class="font-mono">{formatDuration(effectiveDuration)}</span>
									{/if}
								</div>
							</div>
						</div>

						<!-- Right section: likes, comments, downloads -->
						<div
							class="relative z-10 flex items-center gap-1 self-end pl-14 sm:shrink-0 sm:gap-2 sm:self-auto sm:pl-2"
						>
							<!-- Chapter like button -->
							<Button
								variant="ghost"
								size="sm"
								disabled={!isAvailable}
								class="h-11 min-w-11 gap-1 px-2.5 text-xs transition-colors sm:h-8 sm:min-w-0 sm:px-2 {likedChapterIds.has(
									audioVersionKey(chapter.id, activeVersionId)
								)
									? 'text-rose-500 hover:text-rose-600'
									: 'text-muted-foreground hover:text-foreground'}"
								onclick={(e) => handleToggleChapterLike(e, chapter)}
								title={likedChapterIds.has(audioVersionKey(chapter.id, activeVersionId))
									? strings.volume.removeLikeTitle
									: strings.volume.addLikeTitle}
								aria-label={(likedChapterIds.has(audioVersionKey(chapter.id, activeVersionId))
									? strings.volume.removeLikeAria(chapter.title)
									: strings.volume.addLikeAria(chapter.title)) +
									` ${formatStatNumber(likesFor(chapter))}`}
							>
								<Heart
									class="h-3.5 w-3.5 transition-transform active:scale-125 {likedChapterIds.has(
										audioVersionKey(chapter.id, activeVersionId)
									)
										? 'fill-rose-500 text-rose-500'
										: ''}"
								/>
								<span class="font-medium">{formatStatNumber(likesFor(chapter))}</span>
							</Button>

							<!-- Comments button for chapter -->
							<Button
								variant="ghost"
								size="icon"
								disabled={!isAvailable}
								class="h-11 w-11 text-muted-foreground hover:text-foreground sm:h-8 sm:w-8"
								onclick={(e) => openComments(e, chapter)}
								title={strings.volume.chapterCommentsTitle}
								aria-label={strings.volume.chapterCommentsAria(chapter.title)}
							>
								<MessageSquare class="h-4 w-4" />
							</Button>

							<!-- Chapter download button for the selected audio version. -->
							{#if isAvailable}
								<DownloadButton
									{chapter}
									version={versionTrack
										? {
												versionId: activeVersionId,
												title: versionTrack.title,
												audioUrl: versionTrack.audioUrl,
												durationSeconds: versionTrack.durationSeconds,
												audioSizeBytes: versionTrack.audioSizeBytes
											}
										: undefined}
									class="h-11 min-w-11 sm:h-8 sm:min-w-8"
								/>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ul>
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
