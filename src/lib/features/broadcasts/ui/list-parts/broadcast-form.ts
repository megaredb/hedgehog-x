import { strings } from '$lib/shared/constants';
import {
	MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS,
	validateBroadcastScheduledStart
} from '$lib/entities/broadcast';
import { parseBroadcastStartDateTime } from '$lib/shared/lib/utils';

export interface BroadcastFormScheduleInput {
	scheduledStartAt: string;
	scheduledStartAtIso: string;
}

export interface BroadcastFormPlaylistInput {
	available: boolean;
}

/** Schedule/title checks run on the first (Details) step. */
export function validateBroadcastSchedule(schedule: BroadcastFormScheduleInput): string | null {
	const parsed = schedule.scheduledStartAtIso
		? new Date(schedule.scheduledStartAtIso)
		: parseBroadcastStartDateTime(schedule.scheduledStartAt, schedule.scheduledStartAtIso);
	return validateBroadcastScheduledStart(parsed, {
		maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
	});
}

/** Client-side checks run before the native POST submit. */
export function validateBroadcastForm(
	schedule: BroadcastFormScheduleInput,
	resolvedPlaylist: readonly BroadcastFormPlaylistInput[]
): string | null {
	const scheduleError = validateBroadcastSchedule(schedule);
	if (scheduleError) return scheduleError;
	if (resolvedPlaylist.length === 0) return strings.broadcasts.programEmptyError;
	if (resolvedPlaylist.some((row) => !row.available)) {
		return strings.broadcasts.programUnavailableError;
	}
	return null;
}

/** Gallery options: server covers plus the broadcast's current cover when it is not listed. */
export function buildCoverGalleryOptions(
	coverOptions: readonly { url: string; label: string }[],
	editingCoverUrl: string | null,
	currentCoverLabel: string
): Array<{ url: string; label: string }> {
	const options = coverOptions.map((option) => ({ ...option }));
	if (editingCoverUrl && !options.some((option) => option.url === editingCoverUrl)) {
		options.unshift({ url: editingCoverUrl, label: currentCoverLabel });
	}
	return options;
}
