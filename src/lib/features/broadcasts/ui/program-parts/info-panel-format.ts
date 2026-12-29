import { strings } from '$lib/shared/constants';

/** Formats the mute expiry shown in the host's muted-users list. */
export function formatMuteUntil(expiresAt: string | null): string {
	if (!expiresAt) return strings.broadcasts.muteUntilEndOfBroadcast;
	const date = new Date(expiresAt);
	if (Number.isNaN(date.getTime())) return strings.broadcasts.muteTempFallback;
	return strings.broadcasts.muteUntilTime(
		date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
	);
}
