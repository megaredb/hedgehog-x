import { error } from '@sveltejs/kit';

export const CHAT_READ_ONLY_MESSAGE = 'Чат доступен только для чтения';

export interface ChatWritePolicy {
	readOnly: boolean;
}

/** One server-side gate for chat mutations; adapters map their lifecycle to readOnly. */
export function assertChatWritable(
	policy: ChatWritePolicy,
	message = CHAT_READ_ONLY_MESSAGE
): void {
	if (policy.readOnly) throw error(409, message);
}
