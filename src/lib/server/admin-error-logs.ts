import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { appErrorLogs } from '$lib/server/db';
import { sanitizeDisplayName } from '$lib/shared/lib/utils';

export type ErrorLogSource = 'server' | 'client' | 'media';

/** Maps a joined error-log row to a display name safe for the admin UI. */
export function withSanitizedErrorLogUserName<
	T extends { userId: string | null; userName: string | null; userCustomName: string | null }
>(row: T): Omit<T, 'userName'> & { userName: string | null } {
	return {
		...row,
		userName: row.userId ? sanitizeDisplayName(row.userCustomName?.trim() || row.userName) : null
	};
}

export function parseErrorLogId(form: FormData): string {
	return String(form.get('id') ?? '').trim();
}

function errorLogFilter(id: string, source?: ErrorLogSource) {
	return source
		? and(eq(appErrorLogs.id, id), eq(appErrorLogs.source, source))
		: eq(appErrorLogs.id, id);
}

/** Shared error-log mutations for admin/errors and admin/media adapters. */
export async function resolveErrorLog(id: string, source?: ErrorLogSource): Promise<void> {
	await db.update(appErrorLogs).set({ resolvedAt: new Date() }).where(errorLogFilter(id, source));
}

export async function reopenErrorLog(id: string): Promise<void> {
	await db.update(appErrorLogs).set({ resolvedAt: null }).where(eq(appErrorLogs.id, id));
}

export async function deleteErrorLog(id: string, source?: ErrorLogSource): Promise<void> {
	await db.delete(appErrorLogs).where(errorLogFilter(id, source));
}

export async function deleteResolvedErrorLogs(): Promise<void> {
	await db.delete(appErrorLogs).where(isNotNull(appErrorLogs.resolvedAt));
}

export async function clearErrorLogs(): Promise<void> {
	await db.delete(appErrorLogs);
}
