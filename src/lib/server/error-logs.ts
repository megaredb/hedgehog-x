import { asc, count, inArray, isNotNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { appErrorLogs } from '$lib/server/db/schema';
import {
	normalizeErrorLogInput,
	type ErrorLogLevel,
	type ErrorLogSource
} from '$lib/server/error-log-utils';

const MAX_RETAINED_ERROR_ROWS = 2000;

export async function recordAppError(raw: {
	source: ErrorLogSource;
	level?: ErrorLogLevel;
	message: unknown;
	stack?: unknown;
	route?: unknown;
	url?: unknown;
	method?: unknown;
	status?: unknown;
	userId?: unknown;
	userAgent?: unknown;
}): Promise<void> {
	const normalized = normalizeErrorLogInput(raw);
	if (!normalized) return;

	try {
		const now = new Date();
		await db
			.insert(appErrorLogs)
			.values({
				source: normalized.source,
				level: normalized.level,
				message: normalized.message,
				stack: normalized.stack,
				route: normalized.route,
				url: normalized.url,
				method: normalized.method,
				status: normalized.status,
				userId: normalized.userId,
				userAgent: normalized.userAgent,
				fingerprint: normalized.fingerprint,
				occurrences: 1,
				firstSeenAt: now,
				lastSeenAt: now,
				resolvedAt: null
			})
			.onConflictDoUpdate({
				target: appErrorLogs.fingerprint,
				set: {
					occurrences: sql`${appErrorLogs.occurrences} + 1`,
					lastSeenAt: now,
					resolvedAt: null,
					...(normalized.stack ? { stack: normalized.stack } : {}),
					...(normalized.url ? { url: normalized.url } : {}),
					...(normalized.userId ? { userId: normalized.userId } : {}),
					...(normalized.userAgent ? { userAgent: normalized.userAgent } : {})
				}
			});

		// Opportunistically keep the log table bounded without failing writes.
		const [totalRow] = await db.select({ count: count() }).from(appErrorLogs);
		const excess = Number(totalRow?.count ?? 0) - MAX_RETAINED_ERROR_ROWS;
		if (excess > 50) {
			const oldResolved = await db
				.select({ id: appErrorLogs.id })
				.from(appErrorLogs)
				.where(isNotNull(appErrorLogs.resolvedAt))
				.orderBy(asc(appErrorLogs.lastSeenAt))
				.limit(excess);
			const ids = oldResolved.map((r) => r.id);
			const remaining = excess - ids.length;
			if (remaining > 0) {
				const oldestAny = await db
					.select({ id: appErrorLogs.id })
					.from(appErrorLogs)
					.orderBy(asc(appErrorLogs.lastSeenAt))
					.limit(remaining);
				for (const row of oldestAny) {
					if (!ids.includes(row.id)) ids.push(row.id);
				}
			}
			if (ids.length > 0) {
				await db.delete(appErrorLogs).where(inArray(appErrorLogs.id, ids));
			}
		}
	} catch {
		// Error collection must never throw into application handlers.
	}
}
