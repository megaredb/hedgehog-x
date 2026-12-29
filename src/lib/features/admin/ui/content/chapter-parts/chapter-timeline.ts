import { formatDuration } from '$lib/shared/lib/utils';
import type {
	AdminAudioVersion,
	AdminChapterMoment,
	AdminChapterOption,
	AdminIllustration
} from '../types';

/** Imperative seek API exposed by the studio player to the moments list. */
export interface ChapterStudioPlayerApi {
	seekTo: (seconds: number) => void;
}

/** Audio track of a chapter version, as passed to the timeline studio. */
export interface StudioVolumeTrack {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
}

/** Moments of the selected chapter/version ordered as they appear on the timeline. */
export function filterChapterMoments(
	moments: readonly AdminChapterMoment[],
	chapterId: string,
	versionId: string
): AdminChapterMoment[] {
	return moments
		.filter((m) => m.chapterId === chapterId && (m.versionId || 'default') === versionId)
		.sort((a, b) => a.timestampSeconds - b.timestampSeconds || a.sortOrder - b.sortOrder);
}

export function chapterVersionTracks(
	volumeTracks: readonly StudioVolumeTrack[],
	chapterId: string
): StudioVolumeTrack[] {
	return volumeTracks.filter((track) => track.chapterId === chapterId);
}

export function activeChapterTrack(
	availableTracks: readonly StudioVolumeTrack[],
	versionId: string
): StudioVolumeTrack | null {
	if (versionId === 'default') return null;
	return availableTracks.find((track) => track.versionId === versionId) ?? null;
}

export function studioAudioSrc(
	activeTrack: StudioVolumeTrack | null,
	chapter: AdminChapterOption | null
): string {
	return activeTrack?.audioUrl ?? chapter?.audioUrl ?? '';
}

export function studioChapterDuration(
	activeTrack: StudioVolumeTrack | null,
	chapter: AdminChapterOption | null
): number {
	return Math.max(0, activeTrack?.durationSeconds ?? chapter?.durationSeconds ?? 0);
}

export function effectiveStudioDuration(mediaDuration: number, chapterDuration: number): number {
	return mediaDuration > 0 ? mediaDuration : chapterDuration;
}

/** Clamps a seek target to the known duration; an unknown duration only applies the lower bound. */
export function clampStudioSeek(seconds: number, duration: number): number {
	return Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds);
}

/** Seek target for a click on the timeline bar. */
export function studioSeekFromPointer(
	clientX: number,
	left: number,
	width: number,
	duration: number
): number {
	if (!(duration > 0) || !(width > 0)) return 0;
	const ratio = Math.max(0, Math.min(1, (clientX - left) / width));
	return clampStudioSeek(ratio * duration, duration);
}

export function studioProgressPercent(currentTime: number, duration: number): number {
	if (!(duration > 0)) return 0;
	return Math.max(0, Math.min(100, (currentTime / duration) * 100));
}

/** Position of a moment pin on the timeline, in percent. */
export function timelineMarkerPercent(timestampSeconds: number, duration: number): number {
	if (!(duration > 0)) return 0;
	return Math.max(0, Math.min(100, (timestampSeconds / duration) * 100));
}

export function studioTimecodeMax(duration: number): number {
	return Math.max(1, Math.ceil(duration || 86_400));
}

export function studioVersionLabel(
	versionId: string,
	audioVersions: readonly AdminAudioVersion[]
): string {
	if (versionId === 'default') return 'Основная озвучка';
	return audioVersions.find((version) => version.id === versionId)?.label ?? versionId;
}

export function illustrationOptionLabel(illustration: AdminIllustration): string {
	return illustration.caption
		? illustration.caption.slice(0, 32)
		: `Илл. № ${illustration.sortOrder}`;
}

/** Rounded draft timecode of a moment row. */
export function momentTimecode(moment: AdminChapterMoment): number {
	return Math.round(moment.timestampSeconds);
}

export function momentDeleteDescription(moment: AdminChapterMoment): string {
	return `Удалить таймкод «${moment.title}» (${formatDuration(moment.timestampSeconds)})?`;
}

export function momentSaveFailureMessage(data: unknown): string | undefined {
	if (!data || typeof data !== 'object') return undefined;
	const error = (data as { error?: unknown }).error;
	return typeof error === 'string' && error ? error : undefined;
}

/** Keeps the selection valid when the chapters list changes. */
export function resolveStudioChapterSelection(
	chapters: readonly AdminChapterOption[],
	selectedChapterId: string
): string {
	if (chapters.some((chapter) => chapter.id === selectedChapterId)) return selectedChapterId;
	return chapters[0]?.id ?? '';
}

/** Falls back to the default voice over when a named version disappears. */
export function resolveStudioVersionSelection(
	availableTracks: readonly StudioVolumeTrack[],
	selectedVersionId: string
): string {
	if (selectedVersionId === 'default') return selectedVersionId;
	return availableTracks.some((track) => track.versionId === selectedVersionId)
		? selectedVersionId
		: 'default';
}
