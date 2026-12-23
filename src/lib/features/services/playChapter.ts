import { audioStore } from '$lib/features/audio-player/model/audio-store.svelte';
import type { Track } from '$lib/entities/audio';
import {
	db,
	type OfflineBook,
	type OfflineChapter,
	type OfflineVolume
} from '$lib/features/offline-db';
import { normalizeVersionId } from '$lib/entities/audio';
import { formatVolumeLabel } from '$lib/shared/lib/utils';
import { syncService } from '$lib/features/services/syncService';
import { strings } from '$lib/shared/constants';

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
		artist: input.book?.title || strings.common.appName,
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
		const volumeId = input.chapter?.volumeId ?? input.volume?.id ?? '';
		const chapters =
			input.chapters ??
			(volumeId
				? await db.chapters.where('volumeId').equals(volumeId).sortBy('chapterNumber')
				: []);

		if (versionId !== 'default') {
			const chapterIds = chapters.map((c) => c.id);
			let versionRows = chapterIds.length
				? await db.chapterAudioVersions
						.where('versionId')
						.equals(versionId)
						.filter((row) => chapterIds.includes(row.chapterId))
						.toArray()
				: [];
			if (versionRows.length === 0 && input.book?.id) {
				await syncService.syncBookDetails(input.book.id);
				versionRows = chapterIds.length
					? await db.chapterAudioVersions
							.where('versionId')
							.equals(versionId)
							.filter((row) => chapterIds.includes(row.chapterId))
							.toArray()
					: [];
			}
			const versionByChapter = new Map(versionRows.map((row) => [row.chapterId, row]));
			tracks = chapters.flatMap((chapter) => {
				const ver =
					versionByChapter.get(chapter.id) ??
					(chapter.id === input.chapterId ? input.version : undefined);
				if (!ver) return [];
				return [
					{
						id: chapter.id,
						title: ver.title || chapter.title || strings.helpers.chapterFallback,
						url: ver.audioUrl,
						duration: ver.durationSeconds,
						versionId,
						...meta,
						...(chapter.id === input.chapterId ? { startTime: position } : {})
					}
				];
			});
			if (tracks.length === 0) {
				const version = await resolveVersion(input, versionId);
				if (!version) return false;
				const chapter = input.chapter ?? chapters.find((item) => item.id === input.chapterId);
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
			}
		} else {
			tracks = chapters.map((chapter) => ({
				id: chapter.id,
				title: chapter.title,
				url: chapter.audioUrl,
				duration: chapter.durationSeconds,
				versionId: 'default',
				...meta,
				...(chapter.id === input.chapterId ? { startTime: position } : {})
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
