const REGEXP_SPECIAL_CHARS = '.*+?^$()|[]{}' + String.fromCharCode(92);

/**
 * Case-sensitive mention pattern for one user name. The name is escaped, and a
 * mention only counts when followed by whitespace, punctuation or the end of text.
 */
export function mentionNamePattern(name: string | null | undefined): RegExp | null {
	const trimmed = name?.trim();
	if (!trimmed) return null;
	const escaped = trimmed
		.split('')
		.map((char) => (REGEXP_SPECIAL_CHARS.includes(char) ? String.fromCharCode(92) + char : char))
		.join('');
	return new RegExp(`@${escaped}(?=\\s|$|[.,!?;:])`, 'u');
}

/** Whether a message body actually @mentions the given display name. */
export function messageMentionsName(
	body: string | null | undefined,
	name: string | null | undefined
): boolean {
	if (!body) return false;
	const pattern = mentionNamePattern(name);
	return pattern ? pattern.test(body) : false;
}

/** Message ids whose body mentions the given user name. */
export function mentionMessageIds<T extends { id: string; body: string }>(
	messages: readonly T[],
	currentUserName: string | null | undefined
): string[] {
	const pattern = mentionNamePattern(currentUserName);
	if (!pattern) return [];
	return messages.filter((message) => pattern.test(message.body)).map((message) => message.id);
}

/** Link that opens the broadcast chat at a specific message. */
export function broadcastChatMessageHref(broadcastId: string, messageId: string): string {
	return (
		'/broadcasts/' +
		encodeURIComponent(broadcastId) +
		'?tab=chat&message=' +
		encodeURIComponent(messageId)
	);
}
