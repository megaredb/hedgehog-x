import { broadcastKind, type BroadcastState } from '$lib/broadcasts/domain';
import { isBroadcastChatReadOnly } from '$lib/broadcasts/chat-capabilities';
import { assertChatWritable } from '$lib/server/chat/policy';

export { isBroadcastChatWriteAction } from '$lib/broadcasts/chat-capabilities';

/** Broadcast adapter: replay (published) is read-only for every chat mutation. */
export function assertBroadcastChatWritable(state: BroadcastState, now = new Date()): void {
	assertChatWritable(
		{ readOnly: isBroadcastChatReadOnly(broadcastKind(state, now)) },
		'Чат записи доступен только для чтения'
	);
}
