import { pageTitle, strings } from '$lib/shared/constants';
import { formatDuration, resolveMediaUrl } from '$lib/shared/lib/utils';

export interface ClipWindow {
	startSeconds: number;
	endSeconds: number;
}

/** Minimal shape of the shared audio player track that identifies a clip preview. */
export interface ClipTrackLike {
	id?: string | number;
	versionId?: string | null;
	clipPreview?: boolean;
	clipStart?: number | null;
	clipEnd?: number | null;
}

export type ClipSaveState = 'idle' | 'saving' | 'saved' | 'error';

export function clipDurationSeconds(window: ClipWindow): number {
	return Math.max(1, window.endSeconds - window.startSeconds);
}

export function clipRangeLabel(window: ClipWindow): string {
	return `${formatDuration(window.startSeconds)} – ${formatDuration(window.endSeconds)}`;
}

export function clipRangeCompact(window: ClipWindow): string {
	return `${formatDuration(window.startSeconds)}–${formatDuration(window.endSeconds)}`;
}

export function clipOgTitle(chapterTitle: string, bookTitle: string): string {
	return pageTitle(`${chapterTitle} · ${bookTitle} — ${strings.clipPage.ogTitleSuffix}`);
}

export function clipOgDescription(input: {
	note?: string | null;
	window: ClipWindow;
	bookTitle: string;
	volumeLabel: string;
}): string {
	const range = clipRangeCompact(input.window);
	if (input.note) {
		return strings.clipPage.ogNoteDescription(input.note, range, input.volumeLabel);
	}
	return strings.clipPage.ogDefaultDescription(range, input.bookTitle, input.volumeLabel);
}

/** Absolute og:image URL; falls back to the logo when the cover cannot be resolved. */
export function clipOgImage(coverUrl: string, origin: string): string {
	const resolved = resolveMediaUrl(coverUrl);
	try {
		return new URL(resolved, origin).href;
	} catch {
		return new URL('/logo.webp', origin).href;
	}
}

export function clipCoverUrl(
	volume: { coverUrl?: string | null },
	book: { coverUrl?: string | null }
): string {
	return volume.coverUrl || book.coverUrl || '/logo.webp';
}

export function isCurrentClipTrack(
	track: ClipTrackLike | null | undefined,
	clip: ClipWindow & { versionId?: string | null },
	chapterId: string
): boolean {
	return (
		track?.clipPreview === true &&
		String(track.id) === chapterId &&
		(track.versionId ?? 'default') === (clip.versionId ?? 'default') &&
		track.clipStart === clip.startSeconds &&
		track.clipEnd === clip.endSeconds
	);
}

/** Current time inside the clip: pending seek wins, then the shared player clamped to the range. */
export function clipCurrentTime(
	window: ClipWindow,
	options: { isCurrent: boolean; playerTime: number; pendingTime: number | null }
): number {
	if (options.pendingTime !== null) return options.pendingTime;
	if (!options.isCurrent) return window.startSeconds;
	return Math.max(window.startSeconds, Math.min(window.endSeconds, options.playerTime));
}

/** Never seek past the last 0.25s of the clip, and never before its start. */
export function clampClipTime(window: ClipWindow, seconds: number): number {
	const max = Math.max(window.startSeconds, window.endSeconds - 0.25);
	return Math.max(window.startSeconds, Math.min(max, seconds));
}

/** Resume from the paused point, or restart when it is outside or almost at the clip end. */
export function clipResumeTime(window: ClipWindow, resumeAt: number): number {
	const fromStart = resumeAt >= window.endSeconds - 0.5 || resumeAt < window.startSeconds;
	return fromStart ? window.startSeconds : resumeAt;
}

/** Seconds for a 0..1 ratio on the clip waveform. */
export function clipSeekSeconds(window: ClipWindow, ratio: number): number {
	const clamped = Math.max(0, Math.min(1, ratio));
	return window.startSeconds + clamped * clipDurationSeconds(window);
}

/** Seconds for a 0..100 pointer percentage on the clip waveform. */
export function clipPreviewSeconds(window: ClipWindow, percent: number): number {
	return window.startSeconds + (percent / 100) * clipDurationSeconds(window);
}

/** Pointer percentage inside the waveform rect (0..100), or 0 for a degenerate rect. */
export function clipPercentFromClientX(clientX: number, left: number, width: number): number {
	if (width <= 0) return 0;
	return Math.max(0, Math.min(100, ((clientX - left) / width) * 100));
}
