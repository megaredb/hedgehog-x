/**
 * Parses Telegram post URLs or paths:
 * - https://t.me/channel_name/123
 * - http://t.me/channel_name/123
 * - t.me/channel_name/123?single
 * - channel_name/123
 *
 * Rejects non-Telegram URLs, private channel links (t.me/c/123/456),
 * and forum topic links (t.me/channel_name/5/123) that Telegram's
 * discussion widget does not support.
 *
 * Returns 'channel_name/123' format required for Telegram comments widget.
 */
const TELEGRAM_DISCUSSION_URL_RE =
	/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([a-zA-Z][a-zA-Z0-9_]{3,31})\/(\d+)(?:[/?#].*)?$/i;
const TELEGRAM_DISCUSSION_BARE_RE = /^@?([a-zA-Z][a-zA-Z0-9_]{3,31})\/(\d+)$/;

export function extractTelegramDiscussion(urlOrPath: string | null | undefined): string | null {
	if (!urlOrPath) return null;
	const trimmed = urlOrPath.trim();
	if (!trimmed) return null;

	const urlMatch = trimmed.match(TELEGRAM_DISCUSSION_URL_RE);
	if (urlMatch) {
		const [, channel, postId] = urlMatch;
		// Reject forum topic paths like t.me/channel/5/123 (two numeric segments after channel)
		const afterPost = trimmed.slice(
			trimmed.indexOf(`${channel}/${postId}`) + `${channel}/${postId}`.length
		);
		if (/^\/\d+/.test(afterPost)) return null;
		return `${channel}/${postId}`;
	}

	const bareMatch = trimmed.match(TELEGRAM_DISCUSSION_BARE_RE);
	if (bareMatch) {
		return `${bareMatch[1]}/${bareMatch[2]}`;
	}

	return null;
}

export function telegramDiscussionWebUrl(urlOrPath: string | null | undefined): string | null {
	const parsed = extractTelegramDiscussion(urlOrPath);
	return parsed ? `https://t.me/${parsed}` : null;
}
