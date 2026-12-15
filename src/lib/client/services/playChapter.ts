import { audioStore } from '$lib/audio-store.svelte';
import type { Track } from '$lib/html-audio.js';
import { db, type OfflineBook, type OfflineChapter, type OfflineVolume } from '$lib/client/db';
import { normalizeVersionId } from '$lib/audio-version';
import { formatVolumeLabel } from '$lib/utils/format';
import { syncService } from './syncService';
import strings from '$lib/constants/strings';

export interface ChapterPlaybackInput {
	chapterId: string;
	versionId?: string | null;
	position?: number;
	clipStart?: number | null;
	clipEnd?: number | null;
	chapter?: OfflineChapter | null;
	chapters?: OfflineChapter[];
	volume?: OfflineVolume | null;
	book?: OfflineBook | null;
	version?: { title: string; audioUrl: string; durationSeconds: number } | null;
	/** Pre-built queue for the selected volume/version (VolumeChaptersTab). */
	tracks?: Track[];
	/** Volume chapter row toggles play/pause when it is already current. */
	toggleCurrent?: boolean;
}

function safePosition(value: number | undefined): number {
	return Number.isFinite(value) && value! > 0 ? Math.max(0, Math.floor(value!)) : 0;
}

function metadata(input: ChapterPlaybackInput) {
	const album = input.volume?.title || formatVolumeLabel(input.volume ?? null);
	return {
		album: album || strings.helpers.untitledAlbum,
		artist: input.book?.title || 'Hedgehog X',
		artwork: input.volume?.coverUrl || input.book?.coverUrl || undefined,
		blurhash: input.volume?.blurhash || input.book?.blurhash || undefined,
		volumeId: input.volume?.id,
		bookId: input.book?.id
	};
}

async function resolveVersion(
	input: ChapterPlaybackInput,
	versionId: string
): Promise<ChapterPlaybackInput['version']> {
	if (versionId === 'default') return null;
	if (input.version) return input.version;
	let version = await db.chapterAudioVersions
		.where({ chapterId: input.chapterId, versionId })
		.first();
	if (!version && input.book?.id) {
		await syncService.syncBookDetails(input.book.id);
		version = await db.chapterAudioVersions
			.where({ chapterId: input.chapterId, versionId })
			.first();
	}
	return version ?? null;
}

/**
 * Single entry point for "play this chapter/version from history, bookmarks,
 * the volume page or the broadcast page". Keeps clip and broadcast rules in one
 * place instead of four slightly different copies.
 */
export async function playChapter(input: ChapterPlaybackInput): Promise<boolean> {
	const versionId = normalizeVersionId(input.versionId);
	const position = safePosition(input.position);
	const clipStart = input.clipStart != null && input.clipEnd != null ? input.clipStart : null;
	const clipEnd = clipStart != null ? input.clipEnd : null;
	const currentVersion = normalizeVersionId(audioStore.currentTrack?.versionId);
	if (
		audioStore.currentTrack?.id === input.chapterId &&
		!audioStore.currentTrack.broadcastId &&
		currentVersion === versionId
	) {
		if (input.toggleCurrent) {
			if (audioStore.isPlaying) audioStore.pause();
			else audioStore.play();
			return true;
		}
		if (clipStart != null && clipEnd != null) audioStore.setClipRange(clipStart, clipEnd);
		else audioStore.clearClipRange();
		audioStore.seek(position);
		if (!audioStore.isPlaying) audioStore.play();
		return true;
	}

	const meta = metadata(input);
	let tracks = input.tracks;
	if (!tracks) {
		if (versionId !== 'default') {
			const version = await resolveVersion(input, versionId);
			if (!version) return false;
			const chapter = input.chapter ?? input.chapters?.find((item) => item.id === input.chapterId);
			tracks = [
				{
					id: input.chapterId,
					title: version.title || chapter?.title || strings.helpers.chapterFallback,
					url: version.audioUrl,
					duration: version.durationSeconds,
					versionId,
					...meta,
					startTime: position
				}
			];
		} else {
			const chapters =
				input.chapters ??
				(await db.chapters
					.where('volumeId')
					.equals(input.chapter?.volumeId ?? input.volume?.id ?? '')
					.sortBy('chapterNumber'));
			tracks = chapters.map((chapter) => ({
				id: chapter.id,
				title: chapter.title,
				url: chapter.audioUrl,
				duration: chapter.durationSeconds,
				versionId: 'default',
				...meta,
				startTime: chapter.id === input.chapterId ? position : 0
			}));
		}
	}

	const index = tracks.findIndex((track) => String(track.id) === input.chapterId);
	if (index === -1) return false;
	const target = tracks[index];
	tracks[index] = {
		...target,
		startTime: position,
		...(clipStart != null && clipEnd != null ? { clipStart, clipEnd } : {})
	};
	audioStore.setQueueAndPlay(tracks, index);
	return true;
}
