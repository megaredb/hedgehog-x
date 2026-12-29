import {
	chatMessageProgramSeconds,
	resolveChatMessageTiming,
	type BroadcastChatRowMessage,
	type BroadcastIllustration,
	type ChatMessageTimingSegment,
	type ChatTimestamp
} from '$lib/entities/broadcast';
import { strings } from '$lib/shared/constants';
import { formatDuration, formatLocalDateTime } from '$lib/shared/lib/utils';

/** Emoji-only bubbles grow with the number of graphemes (single-size ladder from the row markup). */
export function emojiOnlySizeClass(count: number): string {
	if (count <= 1) return 'text-7xl';
	if (count <= 3) return 'text-6xl';
	if (count <= 6) return 'text-5xl';
	if (count <= 9) return 'text-4xl';
	if (count <= 14) return 'text-3xl';
	if (count <= 20) return 'text-2xl';
	return 'text-xl';
}

/** Caption/tooltip text of a tagged illustration: caption, origin and both timings. */
export function illustrationCaption(image: BroadcastIllustration): string {
	return [
		image.caption,
		[image.volumeTitle ? `Том «${image.volumeTitle}»` : '', image.itemTitle]
			.filter(Boolean)
			.join(' · '),
		`${formatDuration(image.programTimeSeconds)} в эфире · ${formatDuration(image.showAtSeconds)} в главе`
	]
		.filter(Boolean)
		.join(' · ');
}

/** "HH:MM" sent time, or an empty string for an unparseable timestamp. */
export function chatSentTimeLabel(createdAt: ChatTimestamp): string {
	const date = createdAt instanceof Date ? createdAt : new Date(createdAt);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(date);
}

export interface MessageTimingView {
	sentTimeLabel: string;
	sentTimeFullLabel: string;
	programTimeLabel: string | null;
	chapterTimeLabel: string | null;
	recordedTimeTitle: string | undefined;
}

/**
 * Timing labels of one chat row. Live rows use wall-clock program time and the
 * message offset; published rows resolve the recorded audio position from replay segments.
 */
export function resolveMessageTimingView(
	message: BroadcastChatRowMessage,
	kind: string,
	startedAt: ChatTimestamp | null | undefined,
	replaySegments: readonly ChatMessageTimingSegment[] | null | undefined
): MessageTimingView {
	const recordedTiming =
		kind === 'published' ? resolveChatMessageTiming(message, startedAt, replaySegments) : null;
	const recordedTimeLabel = recordedTiming ? formatDuration(recordedTiming.programSeconds) : null;
	let recordedTimeTitle: string | undefined;
	if (recordedTiming?.itemTitle && recordedTiming.audioSeconds !== null) {
		recordedTimeTitle = strings.broadcasts.chatMessageAudioPosition(
			recordedTiming.itemTitle,
			formatDuration(recordedTiming.audioSeconds)
		);
	} else if (recordedTimeLabel) {
		recordedTimeTitle = strings.broadcasts.chatMessageProgramTimeTitle(recordedTimeLabel);
	}
	const programTimingSeconds =
		recordedTiming?.programSeconds ?? chatMessageProgramSeconds(message, startedAt);
	const chapterTimingSeconds =
		recordedTiming?.audioSeconds ?? (kind !== 'published' ? message.offsetSeconds : null);
	return {
		sentTimeLabel: chatSentTimeLabel(message.createdAt),
		sentTimeFullLabel: formatLocalDateTime(message.createdAt),
		programTimeLabel: programTimingSeconds === null ? null : formatDuration(programTimingSeconds),
		chapterTimeLabel: chapterTimingSeconds === null ? null : formatDuration(chapterTimingSeconds),
		recordedTimeTitle
	};
}
