import type { OfflineChapter } from '$lib/features/offline-db';

export const MOMENT_TITLE_MAX_LENGTH = 120;
export const MOMENT_NOTE_MAX_LENGTH = 300;
export const MOMENT_DEFAULT_MAX_DURATION = 86_400;

export interface MomentChapterGroup {
	id: string;
	title: string;
	chapters: OfflineChapter[];
}

/** Group the chapter select options by volume, keeping the source order. */
export function groupMomentChapters(
	chapters: readonly OfflineChapter[],
	volumeTitles: Record<string, string>
): MomentChapterGroup[] {
	const groups: MomentChapterGroup[] = [];
	for (const chapter of chapters) {
		let group = groups.find((candidate) => candidate.id === chapter.volumeId);
		if (!group) {
			group = {
				id: chapter.volumeId,
				title: volumeTitles[chapter.volumeId] ?? '',
				chapters: []
			};
			groups.push(group);
		}
		group.chapters.push(chapter);
	}
	return groups;
}

/** Upper bound for the timecode input: chapter duration or a 24h day. */
export function momentMaxDuration(durationSeconds: number | null | undefined): number {
	return durationSeconds && durationSeconds > 0
		? Math.ceil(durationSeconds)
		: MOMENT_DEFAULT_MAX_DURATION;
}

/** Returns the first validation error of the moment form, or null when valid. */
export function momentValidationError(input: { chapterId: string; title: string }): string | null {
	if (!input.chapterId) return 'Выберите главу';
	if (!input.title.trim()) return 'Укажите название момента';
	return null;
}

export interface MomentSubmissionInput {
	chapterId: string;
	versionId?: string;
	illustrationId?: string;
	title: string;
	timestampSeconds: number;
	note?: string;
}

export interface MomentSubmissionPayload {
	chapterId: string;
	versionId: string;
	illustrationId: string | null;
	title: string;
	timestampSeconds: number;
	note: string | null;
}

/** Request body for POST /api/moments/submissions. */
export function momentSubmissionPayload(input: MomentSubmissionInput): MomentSubmissionPayload {
	return {
		chapterId: input.chapterId,
		versionId: input.versionId || 'default',
		illustrationId: input.illustrationId || null,
		title: input.title.trim(),
		timestampSeconds: input.timestampSeconds,
		note: input.note?.trim() || null
	};
}

/** Clicking the active illustration deselects it. */
export function toggleMomentIllustration(currentId: string, clickedId: string): string {
	return currentId === clickedId ? '' : clickedId;
}

/** Illustration caption used as the initial moment title. */
export function momentCaptionTitle(caption: string | null | undefined): string {
	return (caption ?? '').slice(0, MOMENT_TITLE_MAX_LENGTH);
}
