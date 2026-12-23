import strings from '$lib/shared/constants/strings';

const CONTROL_AND_BIDI =
	// eslint-disable-next-line no-control-regex
	/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

/** Strips invisible/control characters that are used to impersonate names. */
export function sanitizeDisplayName(
	value: unknown,
	fallback: string = strings.helpers.guestFallback
): string {
	if (typeof value !== 'string') return fallback;
	const cleaned = value
		.normalize('NFKC')
		.replace(/[\t\n\r\f\v]/g, ' ')
		.replace(CONTROL_AND_BIDI, '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 80);
	return cleaned || fallback;
}
