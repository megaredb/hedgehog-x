/** Pure helpers and shared types of the admin moments page parts. */
import type { AdminMomentsPageData } from '$lib/server/admin-moments-page';

export type MomentStatus = AdminMomentsPageData['status'];
export type MomentSubmission = AdminMomentsPageData['submissions'][number];

export interface MomentStatusTab {
	value: MomentStatus;
	label: string;
	/** Only the pending tab shows a counter in the header. */
	count: number | null;
}

export function momentStatusTabs(pendingCount: number): MomentStatusTab[] {
	return [
		{ value: 'pending', label: 'На проверке', count: pendingCount },
		{ value: 'approved', label: 'Одобренные', count: null },
		{ value: 'rejected', label: 'Отклонённые', count: null }
	];
}

/** The "С ..." preview button starts five seconds before the suggested timecode. */
export function momentPreviewStart(seconds: number): number {
	return Math.max(0, seconds - 5);
}

export function clampMomentEditedSeconds(seconds: number): number {
	return Math.max(0, Math.round(seconds));
}

/** Seconds read from the audio player, or null when the player reports no finite time. */
export function momentPreviewCaptureSeconds(currentTime: number): number | null {
	if (!Number.isFinite(currentTime)) return null;
	return Math.max(0, Math.floor(currentTime));
}

/** TimecodeInput upper bound: the chapter duration, or the default 24h fallback. */
export function momentTimecodeMax(chapterDuration: number | null | undefined): number {
	return Math.max(1, Math.ceil(chapterDuration || 86_400));
}

export type TimecodeAccessTarget = 'whitelist' | 'blacklist';

/** The access form always toggles its own list: active -> default, otherwise -> target. */
export function nextTimecodeAccess(
	current: string,
	target: TimecodeAccessTarget
): 'default' | TimecodeAccessTarget {
	return current === target ? 'default' : target;
}

export function timecodeAccessLabel(current: string, target: TimecodeAccessTarget): string {
	if (target === 'whitelist') return current === 'whitelist' ? 'Убрать из WL' : 'В белый список';
	return current === 'blacklist' ? 'Разблокировать' : 'В чёрный список';
}
