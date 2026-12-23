import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastReactions } from '$lib/server/db/schema';
import { CHAT_RATE_LIMIT, CHAT_RATE_WINDOW_MS } from '$lib/entities/chat/domain';
import { createRateLimiter } from '$lib/server/rate-limit';

// Same budget as chat messages (CHAT_RATE_LIMIT per CHAT_RATE_WINDOW_MS), tracked
// per broadcast+user. The limiter is in-process like the other chat/rate gates;
// the advisory lock below serializes the toggle itself across processes.
const reactionLimiter = createRateLimiter(CHAT_RATE_LIMIT, CHAT_RATE_WINDOW_MS, {
	mode: 'sliding',
	maxEntries: 10_000
});

export function allowReactionMutation(
	broadcastId: string,
	userId: string,
	now = Date.now()
): boolean {
	return reactionLimiter.allow(`${broadcastId}:${userId}`, now);
}

/**
 * Toggle semantics for one reaction per user/message: the same sole emoji is
 * removed; any other state (none, a different emoji, or legacy duplicates)
 * collapses to the requested emoji.
 */
export function resolveReactionToggle(
	existingEmojis: readonly string[],
	emoji: string
): string | null {
	return existingEmojis.length === 1 && existingEmojis[0] === emoji ? null : emoji;
}

export type ToggleReactionResult =
	| { ok: true; reactions: Record<string, number>; myReaction: string | null }
	| { ok: false; error: 'rate_limited' };

export async function toggleBroadcastReaction(
	broadcastId: string,
	messageId: string,
	userId: string,
	emoji: string,
	options: { bypassLimits?: boolean; now?: Date } = {}
): Promise<ToggleReactionResult> {
	if (
		!options.bypassLimits &&
		!allowReactionMutation(broadcastId, userId, options.now?.getTime())
	) {
		return { ok: false, error: 'rate_limited' };
	}
	return db.transaction(async (tx) => {
		// Same per-broadcast+user advisory xact lock as addMessage: concurrent
		// toggles from one user serialize instead of racing delete/insert.
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext(${broadcastId}), hashtext(${userId}))`
		);
		const existing = await tx
			.select({ emoji: broadcastReactions.emoji })
			.from(broadcastReactions)
			.where(
				and(eq(broadcastReactions.messageId, messageId), eq(broadcastReactions.userId, userId))
			);
		const nextEmoji = resolveReactionToggle(
			existing.map((row) => row.emoji),
			emoji
		);
		await tx
			.delete(broadcastReactions)
			.where(
				and(eq(broadcastReactions.messageId, messageId), eq(broadcastReactions.userId, userId))
			);
		if (nextEmoji) {
			await tx
				.insert(broadcastReactions)
				.values({ messageId, userId, emoji: nextEmoji })
				.onConflictDoNothing();
		}
		const rows = await tx
			.select({ emoji: broadcastReactions.emoji, value: sql<number>`count(*)` })
			.from(broadcastReactions)
			.where(eq(broadcastReactions.messageId, messageId))
			.groupBy(broadcastReactions.emoji);
		const reactions = Object.fromEntries(
			rows.map((row) => [row.emoji, Number(row.value)] as const).sort((a, b) => b[1] - a[1])
		);
		return { ok: true as const, reactions, myReaction: nextEmoji };
	});
}
