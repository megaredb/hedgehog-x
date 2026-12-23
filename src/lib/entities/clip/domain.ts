import { formatDuration } from '$lib/shared/lib/utils';

export const CLIP_MIN_SECONDS = 5;
export const CLIP_MAX_SECONDS = 180;
export const CLIP_MAX_NOTE_LENGTH = 500;

export type ClipRangeValidationResult =
	| { ok: true; startSeconds: number; endSeconds: number; durationSeconds: number }
	| { ok: false; error: string };

/**
 * Validates and normalizes clip boundaries [startSeconds, endSeconds].
 * Enforces CLIP_MIN_SECONDS..CLIP_MAX_SECONDS and clamps against chapter duration when known.
 */
export function validateClipRange(
	rawStart: unknown,
	rawEnd: unknown,
	chapterDurationSeconds?: number | null
): ClipRangeValidationResult {
	const startNum = Number(rawStart);
	const endNum = Number(rawEnd);

	if (!Number.isFinite(startNum) || !Number.isFinite(endNum)) {
		return { ok: false, error: 'Укажите корректные таймкоды начала и конца фрагмента' };
	}

	const startSeconds = Math.max(0, Math.floor(startNum));
	let endSeconds = Math.floor(endNum);

	if (
		typeof chapterDurationSeconds === 'number' &&
		Number.isFinite(chapterDurationSeconds) &&
		chapterDurationSeconds > 0
	) {
		const maxDur = Math.ceil(chapterDurationSeconds);
		if (startSeconds >= maxDur) {
			return { ok: false, error: 'Начало фрагмента выходит за пределы главы' };
		}
		endSeconds = Math.min(endSeconds, maxDur);
	}

	const durationSeconds = endSeconds - startSeconds;
	if (durationSeconds < CLIP_MIN_SECONDS) {
		return {
			ok: false,
			error: `Минимальная длительность фрагмента — ${CLIP_MIN_SECONDS} сек`
		};
	}
	if (durationSeconds > CLIP_MAX_SECONDS) {
		return {
			ok: false,
			error: `Максимальная длительность фрагмента — ${CLIP_MAX_SECONDS} сек (3 мин)`
		};
	}

	return { ok: true, startSeconds, endSeconds, durationSeconds };
}

/**
 * Mirrors the share submission rules: a bookmark without an explicit end shares
 * the next 30 seconds (clamped to the clip limits and the track duration).
 * Used both for creating links and for mapping a bookmark to its existing link.
 */
export function resolveClipRangeForBookmark(input: {
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	durationSeconds?: number | null;
}): { startSeconds: number; endSeconds: number } {
	const maxDuration = Math.max(CLIP_MIN_SECONDS, Math.ceil(input.durationSeconds || 300));
	const startSeconds = Math.max(
		0,
		Math.min(maxDuration - CLIP_MIN_SECONDS, Math.floor(input.timestampSeconds || 0))
	);
	const rawEnd =
		input.endTimestampSeconds != null && input.endTimestampSeconds > startSeconds
			? Math.floor(input.endTimestampSeconds)
			: startSeconds + 30;
	const endSeconds = Math.max(
		startSeconds + CLIP_MIN_SECONDS,
		Math.min(maxDuration, startSeconds + CLIP_MAX_SECONDS, rawEnd)
	);
	return { startSeconds, endSeconds };
}

export function normalizeClipNote(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	const trimmed = raw.trim().slice(0, CLIP_MAX_NOTE_LENGTH);
	return trimmed.length > 0 ? trimmed : null;
}

export function clipSegmentProgress(
	currentAudioTime: number,
	startSeconds: number,
	endSeconds: number
): { elapsed: number; duration: number; percent: number } {
	const duration = Math.max(1, endSeconds - startSeconds);
	const clamped = Math.max(startSeconds, Math.min(endSeconds, Number(currentAudioTime) || 0));
	const elapsed = clamped - startSeconds;
	const percent = Math.max(0, Math.min(100, (elapsed / duration) * 100));
	return { elapsed, duration, percent };
}

/**
 * Generates deterministic normalized waveform heights (0.2..1) from a clip slug.
 */
export function buildClipWaveformBars(seed: string, barCount = 40): number[] {
	let hash = 0x811c9dc5;
	for (let i = 0; i < seed.length; i++) {
		hash ^= seed.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	const bars: number[] = [];
	for (let i = 0; i < barCount; i++) {
		hash ^= i + 1;
		hash = Math.imul(hash, 0x01000193);
		const normalized = ((hash >>> 0) % 1000) / 1000;
		const envelope = 0.55 + 0.45 * Math.sin(((i + 0.5) / barCount) * Math.PI);
		const height = Math.max(0.18, Math.min(1, (0.28 + normalized * 0.72) * envelope));
		bars.push(Number(height.toFixed(3)));
	}
	return bars;
}

export function buildClipShareText(params: {
	bookTitle?: string | null;
	volumeLabel?: string | null;
	chapterTitle?: string | null;
	startSeconds: number;
	endSeconds: number;
	note?: string | null;
	url: string;
}): string {
	const lines: string[] = [];
	const meta = [params.bookTitle, params.volumeLabel, params.chapterTitle]
		.filter((part): part is string => Boolean(part && part.trim()))
		.join(' · ');
	if (meta) lines.push(`🎧 ${meta}`);
	lines.push(
		`Фрагмент ${formatDuration(params.startSeconds)} – ${formatDuration(params.endSeconds)}`
	);
	if (params.note?.trim()) {
		lines.push(`«${params.note.trim()}»`);
	}
	lines.push(params.url);
	return lines.join('\n');
}
