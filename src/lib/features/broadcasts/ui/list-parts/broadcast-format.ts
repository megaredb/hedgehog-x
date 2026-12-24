import { strings } from '$lib/shared/constants';
import { formatLocalDateTime } from '$lib/shared/lib/utils';

/** Server-rendered dates use Moscow time to match the rest of the SSR pages. */
export const BROADCAST_SSR_TIME_ZONE = 'Europe/Moscow';

export function formatBroadcastDate(value: Date | string, timeZone?: string): string {
	const options: Intl.DateTimeFormatOptions = {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	};
	if (timeZone) options.timeZone = timeZone;
	return new Date(value).toLocaleDateString('ru-RU', options);
}

export function formatBroadcastDateTime(value: Date | string, timeZone?: string): string {
	return formatLocalDateTime(value, {
		style: 'long',
		...(timeZone ? { timeZone } : {})
	});
}

export function formatBroadcastDuration(seconds: number): string {
	const safe = Math.max(0, Math.floor(seconds));
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	return hours > 0
		? strings.broadcasts.durationHoursMinutes(hours, minutes)
		: strings.broadcasts.durationMinutes(minutes);
}
