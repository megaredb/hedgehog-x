import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts } from '$lib/server/db';
import { canManageBroadcast } from '$lib/server/broadcast-access';
import {
	loadBroadcastState,
	markBroadcastEnded,
	markBroadcastStarted
} from '$lib/server/broadcast-state';
import { notifyBroadcastCancelled } from '$lib/server/notifications';
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import { canManageCommunityBroadcast } from '$lib/server/subscription-access';

/**
 * The single server-side command behind the broadcast list form actions and the
 * host API: start, end and delete a broadcast with the same permissions, state
 * checks and side effects. Route handlers stay thin adapters (fail/error).
 */
export type BroadcastHostCommand = 'start' | 'end' | 'cancel' | 'delete';

export interface BroadcastHostCommandUser {
	id: string;
	role?: string | null;
}

export type BroadcastHostCommandResult =
	{ ok: true; message: string } | { ok: false; status: number; error: string };

function failure(status: number, error: string): BroadcastHostCommandResult {
	return { ok: false, status, error };
}

async function deleteBroadcast(
	user: BroadcastHostCommandUser,
	id: string
): Promise<BroadcastHostCommandResult> {
	const [existing] = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			description: broadcasts.description,
			hostUserId: broadcasts.hostUserId,
			coverUrl: broadcasts.coverUrl,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt
		})
		.from(broadcasts)
		.where(eq(broadcasts.id, id))
		.limit(1);
	if (!existing) return failure(404, 'Трансляция не найдена');
	if (!canManageBroadcast(user, existing)) return failure(403, 'Недостаточно прав');
	await db.delete(broadcasts).where(eq(broadcasts.id, id));
	if (existing.coverUrl) {
		await maybeDeleteUnusedBroadcastCover(existing.coverUrl);
	}
	if (!existing.startedAt) {
		try {
			await notifyBroadcastCancelled({
				broadcastId: existing.id,
				title: existing.title,
				hostUserId: existing.hostUserId,
				description: existing.description,
				coverUrl: existing.coverUrl
			});
		} catch {
			// Best effort after the broadcast has already been deleted.
		}
	}
	return { ok: true, message: 'Трансляция удалена' };
}

export async function runBroadcastHostCommand(
	user: BroadcastHostCommandUser | null | undefined,
	command: BroadcastHostCommand,
	rawId: string
): Promise<BroadcastHostCommandResult> {
	if (!user) return failure(401, 'Требуется вход');
	const id = rawId.trim();
	if (!id) return failure(404, 'Трансляция не найдена');
	if (command === 'delete') return deleteBroadcast(user, id);

	const state = await loadBroadcastState(id);
	if (!state) return failure(404, 'Трансляция не найдена');
	if (!canManageBroadcast(user, state)) return failure(403, 'Недостаточно прав');

	if (command === 'end') {
		if (state.endedAt) return failure(400, 'Трансляция уже завершена');
		if (state.cancelledAt) return failure(400, 'Трансляция отменена');
		await markBroadcastEnded(id);
		return { ok: true, message: 'Трансляция завершена' };
	}

	if (command === 'cancel') {
		if (state.startedAt || state.endedAt) {
			return failure(400, 'Отменить можно только ещё не начавшуюся трансляцию');
		}
		if (!state.cancelledAt) {
			await db
				.update(broadcasts)
				.set({ cancelledAt: new Date(), updatedAt: new Date() })
				.where(eq(broadcasts.id, id));
		}
		return { ok: true, message: 'Трансляция отменена' };
	}

	// Starting and any other hosting action follow the same creation-rights gate.
	if (!(await canManageCommunityBroadcast(user.id, user.role))) {
		return failure(403, 'Нужна активная подписка');
	}
	if (state.cancelledAt) {
		return failure(400, 'Трансляция отменена. Возобновите её, изменив дату и время');
	}
	if (state.endedAt) return failure(400, 'Трансляция уже завершена');
	await markBroadcastStarted(id);
	return { ok: true, message: 'Трансляция начата' };
}
