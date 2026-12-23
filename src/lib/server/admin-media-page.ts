import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { fail, type Actions, type ServerLoadEvent } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { appErrorLogs } from '$lib/server/db';
import { user } from '$lib/server/db';
import { requireAdmin } from '$lib/server/admin';
import { getS3Client, isR2DeleteAllowed } from '$lib/server/storage/r2';
import { sanitizeDisplayName } from '$lib/shared/lib/utils';
import { deleteErrorLog, parseErrorLogId, resolveErrorLog } from '$lib/server/admin-error-logs';

// The media page stays focused on the library: only the latest few broken
// files are expanded inline, the full journal lives at /admin/errors.
const UNAVAILABLE_PREVIEW_LIMIT = 3;

export const load = async ({ parent }: ServerLoadEvent) => {
	await parent();

	const mediaOpenWhere = and(isNull(appErrorLogs.resolvedAt), eq(appErrorLogs.source, 'media'));

	const [[unavailableCountRow], unavailableRows] = await Promise.all([
		db.select({ count: count() }).from(appErrorLogs).where(mediaOpenWhere),
		db
			.select({
				id: appErrorLogs.id,
				message: appErrorLogs.message,
				stack: appErrorLogs.stack,
				route: appErrorLogs.route,
				url: appErrorLogs.url,
				method: appErrorLogs.method,
				status: appErrorLogs.status,
				occurrences: appErrorLogs.occurrences,
				firstSeenAt: appErrorLogs.firstSeenAt,
				lastSeenAt: appErrorLogs.lastSeenAt,
				userId: appErrorLogs.userId,
				userName: user.name,
				userCustomName: user.customName
			})
			.from(appErrorLogs)
			.leftJoin(user, eq(user.id, appErrorLogs.userId))
			.where(mediaOpenWhere)
			.orderBy(desc(appErrorLogs.lastSeenAt))
			.limit(UNAVAILABLE_PREVIEW_LIMIT)
	]);

	return {
		hasR2: Boolean(getS3Client()),
		deleteAllowed: getS3Client() ? isR2DeleteAllowed() : true,
		unavailableMediaCount: Number(unavailableCountRow?.count ?? 0),
		unavailableMedia: unavailableRows.map((row) => ({
			...row,
			userName: row.userId ? sanitizeDisplayName(row.userCustomName?.trim() || row.userName) : null
		}))
	};
};

export const actions = {
	resolveUnavailable: async ({ request, locals }) => {
		requireAdmin(locals);
		const id = parseErrorLogId(await request.formData());
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await resolveErrorLog(id, 'media');
		return { success: true, message: 'Запись отмечена как решённая' };
	},
	deleteUnavailable: async ({ request, locals }) => {
		requireAdmin(locals);
		const id = parseErrorLogId(await request.formData());
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await deleteErrorLog(id, 'media');
		return { success: true, message: 'Запись удалена' };
	}
} satisfies Actions;

export type AdminMediaPageData = Awaited<ReturnType<typeof load>>;
export type AdminMediaActionData = import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
