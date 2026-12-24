import { untrack } from 'svelte';
import { audioStore } from '$lib/features/audio-player';
import { forceOffline } from '$lib/features/client';
import { audioVersionKey, broadcastProgressKey } from '$lib/entities/audio';
import { db, useDexie } from '$lib/features/offline-db';
import { readBroadcastReplayTrackMeta, type BroadcastProgramMoment } from '$lib/entities/broadcast';
import {
	buildScheduledArtworks,
	findCurrentChapterMoment,
	isGlobalPlayerMomentLocked,
	momentDisplaySeconds,
	pickActiveArtwork,
	pickActiveChapterMoments,
	resolveReachedMomentSeconds,
	toBroadcastMoments,
	type GlobalPlayerMoment,
	type GlobalPlayerScheduledArtwork
} from './global-player-model';

export interface GlobalPlayerMomentsOptions {
	getIsBroadcast: () => boolean;
	getIsLiveBroadcast: () => boolean;
	getIsCommunityBroadcast: () => boolean;
	getProgramTime: () => number;
	seekProgram: (programSeconds: number) => void;
}

/**
 * Chapter moments, scheduled artworks, spoiler state and the moments panel.
 * Local Dexie queries stay here; broadcast/program state arrives through the
 * option getters so this controller has no route or upper-layer dependency.
 */
export function createGlobalPlayerMoments(options: GlobalPlayerMomentsOptions) {
	let isMomentsPanelOpen = $state(false);
	let showSpoilerMoments = $state(false);
	let fetchedArtworks = $state<GlobalPlayerScheduledArtwork[]>([]);
	let fetchedMoments = $state<GlobalPlayerMoment[]>([]);
	let fetchedMomentsKey = $state('');
	let lastMomentsTrackKey = '';

	const isBroadcast = $derived(options.getIsBroadcast());
	const isLiveBroadcast = $derived(options.getIsLiveBroadcast());
	const isCommunityBroadcast = $derived(options.getIsCommunityBroadcast());
	const programTime = $derived(options.getProgramTime());

	const scheduledArtworks = $derived(
		buildScheduledArtworks(
			Array.isArray(audioStore.currentTrack?.illustrations)
				? audioStore.currentTrack.illustrations
				: fetchedArtworks
		)
	);
	const activeArtwork = $derived(
		pickActiveArtwork(
			scheduledArtworks,
			audioStore.currentTime,
			audioStore.currentTrack?.artwork ?? audioStore.currentTrack?.images?.[0]
		)
	);
	const currentChapterId = $derived(String(audioStore.currentTrack?.id ?? ''));
	const currentVersionId = $derived(
		typeof audioStore.currentTrack?.versionId === 'string'
			? audioStore.currentTrack.versionId
			: 'default'
	);
	const currentMomentsKey = $derived(
		currentChapterId ? currentChapterId + '|' + currentVersionId : ''
	);

	// Depend only on chapter/version identity (not the whole currentTrack object),
	// so broadcast updateTrackMetadata() calls never abort the in-flight fetch,
	// and always clear previous chapter moments immediately on track switch.
	$effect(() => {
		const chapterId = currentChapterId;
		const versionId = currentVersionId;
		const requestKey = currentMomentsKey;
		fetchedArtworks = [];
		fetchedMoments = [];
		fetchedMomentsKey = '';
		if (!chapterId) return;
		if (typeof navigator !== 'undefined' && (!navigator.onLine || forceOffline.enabled)) {
			return;
		}
		const controller = new AbortController();
		fetch(
			'/api/chapters/' +
				encodeURIComponent(chapterId) +
				'/illustrations?versionId=' +
				encodeURIComponent(versionId),
			{
				signal: controller.signal,
				cache: 'no-store'
			}
		)
			.then((response) => (response.ok ? response.json() : null))
			.then((payload) => {
				if (controller.signal.aborted) return;
				const hasTrackIllustrations = Array.isArray(
					untrack(() => audioStore.currentTrack?.illustrations)
				);
				if (!hasTrackIllustrations && Array.isArray(payload?.illustrations)) {
					fetchedArtworks = payload.illustrations;
				}
				if (Array.isArray(payload?.moments)) {
					fetchedMoments = payload.moments;
					fetchedMomentsKey = requestKey;
				}
			})
			.catch(() => {});
		return () => controller.abort();
	});

	const localMomentsQuery = useDexie(
		() => {
			const chapterId = audioStore.currentTrack?.id;
			if (chapterId === undefined || chapterId === null) return Promise.resolve([]);
			return db.chapterMoments.where('chapterId').equals(String(chapterId)).toArray();
		},
		() => [],
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default'
		]
	);

	const activeProgressQuery = useDexie(
		() => {
			const track = audioStore.currentTrack;
			if (!track?.id) return Promise.resolve(undefined);
			if (track.broadcastId) {
				if (track.broadcastLive) return Promise.resolve(undefined);
				return db.progress.get(broadcastProgressKey(String(track.broadcastId)));
			}
			const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
			return db.progress.get(audioVersionKey(String(track.id), versionId));
		},
		() => undefined,
		() => [
			String(audioStore.currentTrack?.broadcastId ?? ''),
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default',
			Math.floor(audioStore.currentTime / 15)
		]
	);

	const broadcastProgramMoments = $derived.by<BroadcastProgramMoment[]>(() => {
		const raw = audioStore.currentTrack?.broadcastProgramMoments;
		return Array.isArray(raw) ? (raw as BroadcastProgramMoment[]) : [];
	});
	const broadcastMomentItems = $derived(toBroadcastMoments(broadcastProgramMoments));
	const activeChapterMoments = $derived.by<GlobalPlayerMoment[]>(() =>
		pickActiveChapterMoments({
			isBroadcast,
			broadcastMoments: broadcastMomentItems,
			chapterId: currentChapterId,
			versionId: currentVersionId,
			currentMomentsKey,
			fetchedMoments,
			fetchedMomentsKey,
			localMoments: localMomentsQuery.data
		})
	);
	const hasMomentPanelContent = $derived(activeChapterMoments.length > 0 || isCommunityBroadcast);
	const momentsPanelTitle = $derived(isBroadcast ? 'Моменты эфира' : 'Моменты главы');

	const replayTrackMeta = $derived(readBroadcastReplayTrackMeta(audioStore.currentTrack));
	const isChapterCompletedForMoments = $derived(
		replayTrackMeta ? false : Boolean(activeProgressQuery.data?.isCompleted)
	);
	const reachedMomentSeconds = $derived(
		resolveReachedMomentSeconds({
			isBroadcast,
			programTime,
			hasReplayMeta: Boolean(replayTrackMeta),
			currentTime: audioStore.currentTime,
			progressSeconds: activeProgressQuery.data?.progressSeconds
		})
	);

	const currentChapterMoment = $derived(
		findCurrentChapterMoment(
			activeChapterMoments,
			isBroadcast ? programTime : audioStore.currentTime,
			isBroadcast
		)
	);

	$effect(() => {
		const track = audioStore.currentTrack;
		const key =
			(track?.broadcastId ?? '') + '|' + (track?.id ?? '') + '|' + (track?.versionId ?? 'default');
		if (key === lastMomentsTrackKey) return;
		lastMomentsTrackKey = key;
		isMomentsPanelOpen = false;
		showSpoilerMoments =
			track?.broadcastId && typeof track.broadcastSpoilersHidden === 'boolean'
				? !track.broadcastSpoilersHidden
				: false;
	});

	$effect(() => {
		const track = audioStore.currentTrack;
		if (!track?.broadcastId || typeof track.broadcastSpoilersHidden !== 'boolean') return;
		const nextShowAll = !track.broadcastSpoilersHidden;
		if (untrack(() => showSpoilerMoments) !== nextShowAll) {
			showSpoilerMoments = nextShowAll;
		}
	});

	function toggleSpoilerMoments() {
		const nextShowAll = !showSpoilerMoments;
		showSpoilerMoments = nextShowAll;
		if (audioStore.currentTrack?.broadcastId) {
			audioStore.updateTrackMetadata({ broadcastSpoilersHidden: !nextShowAll });
		}
	}

	function isMomentLocked(moment: GlobalPlayerMoment): boolean {
		return isGlobalPlayerMomentLocked(moment, {
			isBroadcast,
			reachedSeconds: reachedMomentSeconds,
			showAllSpoilers: showSpoilerMoments,
			isChapterCompleted: isChapterCompletedForMoments
		});
	}

	function displaySeconds(moment: GlobalPlayerMoment): number {
		return momentDisplaySeconds(moment, isBroadcast);
	}

	function seekToMoment(moment: GlobalPlayerMoment) {
		if (isBroadcast && moment.programTimeSeconds !== undefined) {
			options.seekProgram(moment.programTimeSeconds);
			if (!isLiveBroadcast && !audioStore.isPlaying) audioStore.play();
			return;
		}
		audioStore.seek(moment.timestampSeconds);
		if (!audioStore.isPlaying) audioStore.play();
	}

	function setMomentsPanelOpen(open: boolean) {
		isMomentsPanelOpen = open;
	}

	return {
		get isMomentsPanelOpen() {
			return isMomentsPanelOpen;
		},
		set isMomentsPanelOpen(open: boolean) {
			isMomentsPanelOpen = open;
		},
		get showSpoilerMoments() {
			return showSpoilerMoments;
		},
		get activeArtwork() {
			return activeArtwork;
		},
		get activeChapterMoments() {
			return activeChapterMoments;
		},
		get currentChapterMoment() {
			return currentChapterMoment;
		},
		get hasMomentPanelContent() {
			return hasMomentPanelContent;
		},
		get momentsPanelTitle() {
			return momentsPanelTitle;
		},
		isMomentLocked,
		momentDisplaySeconds: displaySeconds,
		seekToMoment,
		toggleSpoilerMoments,
		setMomentsPanelOpen
	};
}
