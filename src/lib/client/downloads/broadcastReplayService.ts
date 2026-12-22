import { cachePage, markPageAppReady } from '$lib/client/page-cache';
import type {
	BroadcastChatMessage,
	BroadcastPinnedMessage,
	BroadcastState
} from '$lib/broadcasts/domain';
import {
	createBroadcastReplaySnapshot,
	type BroadcastReplaySnapshot
} from '$lib/broadcasts/replay-snapshot';

const STATE_CHAT_PAGE_LIMIT = 200;
export const MAX_SNAPSHOT_CHAT_MESSAGES = 5000;

interface BroadcastStateApiPayload {
	broadcast?: BroadcastState & { kind?: string; canReplay?: boolean };
	messages?: BroadcastChatMessage<string>[];
	pinnedMessage?: BroadcastPinnedMessage | null;
	chatOpen?: boolean;
	serverNow?: string;
}

interface BroadcastMessagesApiPayload {
	messages?: BroadcastChatMessage<string>[];
	hasMore?: boolean;
}

async function readErrorMessage(response: Response): Promise<string> {
	try {
		const payload = (await response.json()) as { message?: unknown };
		if (typeof payload?.message === 'string' && payload.message.trim()) return payload.message;
	} catch {
		// Non-JSON error body.
	}
	return `Ошибка загрузки записи (${response.status})`;
}

function toDateParam(value: Date | string): string {
	return value instanceof Date ? value.toISOString() : value;
}

/**
 * Loads a consistent-enough published replay snapshot using the existing replay
 * state + chat APIs: broadcast state with items/segments, the latest chat page,
 * then older chat pages until the history is exhausted (bounded).
 */
export async function fetchBroadcastReplaySnapshot(
	broadcastId: string,
	options: { fetchFn?: typeof fetch; maxMessages?: number } = {}
): Promise<BroadcastReplaySnapshot> {
	const fetchFn = options.fetchFn ?? fetch;
	const maxMessages = Math.max(1, options.maxMessages ?? MAX_SNAPSHOT_CHAT_MESSAGES);
	const base = '/api/broadcasts/' + encodeURIComponent(broadcastId);
	const stateResponse = await fetchFn(base + '/state?limit=' + STATE_CHAT_PAGE_LIMIT, {
		cache: 'no-store',
		credentials: 'same-origin'
	});
	if (!stateResponse.ok) throw new Error(await readErrorMessage(stateResponse));
	const payload = (await stateResponse.json()) as BroadcastStateApiPayload;
	if (!payload?.broadcast || payload.broadcast.id !== broadcastId) {
		throw new Error('Сервер вернул некорректные данные записи');
	}
	if (payload.broadcast.kind !== 'published') {
		throw new Error('Офлайн-скачивание доступно только для опубликованных записей');
	}

	let messages: BroadcastChatMessage<string>[] = Array.isArray(payload.messages)
		? [...payload.messages]
		: [];
	let chatTruncated = false;
	let exhausted = payload.chatOpen === false || messages.length < STATE_CHAT_PAGE_LIMIT;
	while (!exhausted && messages.length < maxMessages) {
		const oldest = messages[0];
		if (!oldest?.createdAt) break;
		const query =
			'before=' +
			encodeURIComponent(toDateParam(oldest.createdAt)) +
			(oldest.id ? '&beforeId=' + encodeURIComponent(oldest.id) : '');
		const olderResponse = await fetchFn(base + '/messages?' + query, {
			cache: 'no-store',
			credentials: 'same-origin'
		});
		if (olderResponse.status === 409) {
			chatTruncated = true;
			exhausted = true;
			break;
		}
		if (!olderResponse.ok) throw new Error(await readErrorMessage(olderResponse));
		const olderPayload = (await olderResponse.json()) as BroadcastMessagesApiPayload;
		const older = Array.isArray(olderPayload.messages) ? olderPayload.messages : [];
		if (older.length === 0) {
			exhausted = true;
			break;
		}
		const known = new Set(messages.map((message) => message.id));
		const fresh = older.filter((message) => !known.has(message.id));
		if (fresh.length === 0) {
			exhausted = true;
			break;
		}
		const room = maxMessages - messages.length;
		if (fresh.length > room) {
			messages = [...fresh.slice(fresh.length - room), ...messages];
			chatTruncated = true;
			exhausted = true;
			break;
		}
		messages = [...fresh, ...messages];
		if (!olderPayload.hasMore) {
			exhausted = true;
			break;
		}
	}
	if (!exhausted) chatTruncated = true;

	return createBroadcastReplaySnapshot({
		broadcast: payload.broadcast,
		messages,
		pinnedMessage: payload.pinnedMessage ?? null,
		chatTruncated
	});
}

/** Cache the replay page HTML + __data.json so it can be opened from downloads offline. */
export async function cacheBroadcastReplayPageForOffline(broadcastId: string): Promise<boolean> {
	const pathname = '/broadcasts/' + encodeURIComponent(broadcastId);
	try {
		const cached = await cachePage(pathname, true);
		if (cached) await markPageAppReady(pathname);
		return cached;
	} catch {
		return false;
	}
}
