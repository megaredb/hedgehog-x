import { audioStore } from '$lib/features/audio-player';
import { db, useDexie } from '$lib/features/offline-db';
import { bookmarkService } from '$lib/features/services';
import { strings } from '$lib/shared/constants';
import { readBroadcastProgramBar, readBroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import type {
	BookmarkEditorTarget,
	BookmarkSavePayload
} from '$lib/features/bookmarks/ui/bookmark-parts';
import {
	buildBookmarkMarkers,
	buildCombinedSeekMarkers,
	type GlobalPlayerMoment
} from './global-player-model';

export interface GlobalPlayerBookmarksOptions {
	getIsBroadcast: () => boolean;
	getIsBroadcastHost: () => boolean;
	getActiveMoments: () => GlobalPlayerMoment[];
	isMomentLocked: (moment: GlobalPlayerMoment) => boolean;
}

/**
 * Bookmark markers, the bookmark editor modal and the bookmark half of the
 * combined seek markers for the global player.
 */
export function createGlobalPlayerBookmarks(options: GlobalPlayerBookmarksOptions) {
	let isBookmarkModalOpen = $state(false);
	let bookmarkTarget = $state<BookmarkEditorTarget | null>(null);
	let isSavingBookmark = $state(false);
	let isBookmarkSaved = $state(false);

	const playerBookmarksQuery = useDexie(
		() => {
			const chapterId = audioStore.currentTrack?.id;
			if (chapterId === undefined || chapterId === null) return Promise.resolve([]);
			return db.bookmarks.where('chapterId').equals(String(chapterId)).toArray();
		},
		() => [],
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default'
		]
	);
	const bookmarkMarkers = $derived(
		buildBookmarkMarkers({
			duration: audioStore.duration,
			track: audioStore.currentTrack,
			isBroadcast: options.getIsBroadcast(),
			isBroadcastHost: options.getIsBroadcastHost(),
			localBookmarks: playerBookmarksQuery.data
		})
	);

	const combinedSeekMarkers = $derived(
		buildCombinedSeekMarkers({
			duration: audioStore.duration,
			bookmarkMarkers,
			moments: options.getActiveMoments(),
			isMomentLocked: options.isMomentLocked
		})
	);

	function openBookmarkModal() {
		const track = audioStore.currentTrack;
		if (!track) return;
		const durationSeconds = audioStore.duration || Number(track.duration ?? 0) || 300;
		const replayMeta = readBroadcastReplayTrackMeta(track);
		const programDurationSeconds =
			replayMeta?.programDurationSeconds ??
			readBroadcastProgramBar(track)?.programDurationSeconds ??
			durationSeconds;
		const programContext =
			track.broadcastId && !track.broadcastLive
				? {
						...(replayMeta ?? {
							segmentId: 'single-replay',
							programStartSeconds: 0,
							programEndSeconds: programDurationSeconds,
							audioStartSeconds: 0,
							audioEndSeconds: durationSeconds,
							programDurationSeconds,
							playbackRate: 1
						}),
						chapterTitle: track.album ?? null
					}
				: null;
		bookmarkTarget = {
			title: track.title ?? strings.player.chapterFallback,
			subtitle: track.album ?? strings.player.volumeFallback,
			audioUrl: track.url ?? null,
			durationSeconds,
			initialStart: Math.floor(audioStore.currentTime),
			initialEnd: null,
			initialNote: '',
			programContext
		};
		isBookmarkSaved = false;
		isBookmarkModalOpen = true;
	}

	async function handleSaveBookmark(payload: BookmarkSavePayload) {
		const track = audioStore.currentTrack;
		if (!track) return;
		isSavingBookmark = true;
		try {
			await bookmarkService.addBookmark({
				chapterId: String(track.id),
				versionId: typeof track.versionId === 'string' ? track.versionId : 'default',
				timestampSeconds: payload.timestampSeconds,
				endTimestampSeconds: payload.endTimestampSeconds,
				note: payload.note,
				...(typeof track.broadcastId === 'string'
					? {
							broadcastId: track.broadcastId,
							broadcastItemId:
								typeof track.broadcastItemId === 'string' ? track.broadcastItemId : null,
							broadcastTitle:
								typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined,
							broadcastBookTitle:
								typeof track.broadcastBookTitle === 'string' ? track.broadcastBookTitle : undefined,
							broadcastVolumeTitle:
								typeof track.broadcastVolumeTitle === 'string'
									? track.broadcastVolumeTitle
									: undefined,
							broadcastCoverUrl:
								typeof track.broadcastCoverUrl === 'string' ? track.broadcastCoverUrl : undefined,
							broadcastHref:
								typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined
						}
					: {})
			});
			isBookmarkSaved = true;
			setTimeout(() => {
				isBookmarkModalOpen = false;
				isBookmarkSaved = false;
			}, 600);
		} finally {
			isSavingBookmark = false;
		}
	}

	function closeBookmarkModal() {
		bookmarkTarget = null;
	}

	return {
		get isBookmarkModalOpen() {
			return isBookmarkModalOpen;
		},
		set isBookmarkModalOpen(open: boolean) {
			isBookmarkModalOpen = open;
		},
		get bookmarkTarget() {
			return bookmarkTarget;
		},
		get isSavingBookmark() {
			return isSavingBookmark;
		},
		get isBookmarkSaved() {
			return isBookmarkSaved;
		},
		get bookmarkMarkers() {
			return bookmarkMarkers;
		},
		get combinedSeekMarkers() {
			return combinedSeekMarkers;
		},
		openBookmarkModal,
		handleSaveBookmark,
		closeBookmarkModal
	};
}
