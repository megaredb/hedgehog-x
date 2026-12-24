import type { BroadcastChatRowMessage } from '$lib/entities/broadcast';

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

/** Visible message ids that mention the current user. */
export function mentionMessageIds(
	messages: readonly BroadcastChatRowMessage[],
	currentUserName: string | null | undefined
): string[] {
	const pattern = mentionNamePattern(currentUserName);
	if (!pattern) return [];
	return messages.filter((message) => pattern.test(message.body)).map((message) => message.id);
}

/** Copy text for the selected messages: bodies in visible order, one per line. */
export function selectedMessagesText(
	messages: readonly BroadcastChatRowMessage[],
	selectedMessageIds: readonly string[]
): string {
	return messages
		.filter((message) => selectedMessageIds.includes(message.id))
		.map((message) => message.body)
		.filter(Boolean)
		.join('\n');
}
