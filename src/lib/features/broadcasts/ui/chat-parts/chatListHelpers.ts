import type { BroadcastChatRowMessage } from '$lib/entities/broadcast';
import { mentionMessageIds, mentionNamePattern } from '$lib/entities/broadcast';

export { mentionMessageIds, mentionNamePattern };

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
