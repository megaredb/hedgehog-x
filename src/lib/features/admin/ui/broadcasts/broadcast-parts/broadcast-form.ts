/** Pure schedule/form conversions shared by the admin broadcast create and edit forms. */
import {
	formatLocalDateTimeInput,
	getLocalTimeZoneLabel,
	localDateTimeInputToIso
} from '$lib/shared/lib/utils';
import type { BroadcastListRow } from './admin-broadcasts';

/** The admin forms render Moscow wall time until the browser hydrates. */
export const BROADCAST_SSR_TIME_ZONE = 'Europe/Moscow';

/** datetime-local value for a broadcast start. */
export function broadcastStartInput(value: Date | string, timeZone?: string): string {
	return formatLocalDateTimeInput(new Date(value), timeZone);
}

/** Default start of a new broadcast: one hour from now, in the same datetime-local format. */
export function defaultBroadcastStartInput(nowMs: number, timeZone?: string): string {
	return formatLocalDateTimeInput(new Date(nowMs + 60 * 60 * 1000), timeZone);
}

/** Hidden ISO field: only the hydrated browser can convert a local input to an instant. */
export function broadcastStartIso(value: string, isBrowser: boolean): string {
	return isBrowser ? localDateTimeInputToIso(value) : '';
}

export function broadcastTimeZoneLabel(value: string, isBrowser: boolean): string {
	return isBrowser ? getLocalTimeZoneLabel(value) : '';
}

export interface BroadcastEditDraft {
	title: string;
	chapterId: string;
	scheduledStartAt: string;
	coverUrl: string;
	description: string;
	saveRecording: boolean;
	publishAfterEnd: boolean;
	chatEnabled: boolean;
}

export type BroadcastDraftRow = Pick<
	BroadcastListRow,
	| 'title'
	| 'chapterId'
	| 'scheduledStartAt'
	| 'coverUrl'
	| 'description'
	| 'saveRecording'
	| 'publishAfterEnd'
	| 'chatEnabled'
>;

/** Seeds the inline editor from the row: nullable columns become empty inputs. */
export function broadcastEditDraft(row: BroadcastDraftRow, timeZone?: string): BroadcastEditDraft {
	return {
		title: row.title,
		chapterId: row.chapterId,
		scheduledStartAt: broadcastStartInput(row.scheduledStartAt, timeZone),
		coverUrl: row.coverUrl ?? '',
		description: row.description ?? '',
		saveRecording: row.saveRecording,
		publishAfterEnd: row.publishAfterEnd,
		chatEnabled: row.chatEnabled
	};
}
