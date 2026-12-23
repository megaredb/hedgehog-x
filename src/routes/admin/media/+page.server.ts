import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { fail, type Actions } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { appErrorLogs } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { isAdminRole, requireAdmin } from '$lib/server/admin';
import { getS3Client, isR2DeleteAllowed } from '$lib/server/storage/r2';
import { sanitizeDisplayName } from '$lib/utils/display-name';
import type { PageServerLoad } from './$types';

const UNAVAILABLE_PREVIEW_LIMIT = 20;

export const load: PageServerLoad = async ({ locals }) => {
	const admin = requireAdmin(locals);
	const fullAdmin = isAdminRole(admin.role);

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
		isFullAdmin: fullAdmin,
		hasR2: Boolean(getS3Client()),
		deleteAllowed: getS3Client() ? isR2DeleteAllowed() : true,
		unavailableMediaCount: Number(unavailableCountRow?.count ?? 0),
		unavailableMedia: unavailableRows.map((row) => ({
			...row,
			userName: row.userId ? sanitizeDisplayName(row.userCustomName?.trim() || row.userName) : null
		}))
	};
};

export const actions: Actions = {
	resolveUnavailable: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await db
			.update(appErrorLogs)
			.set({ resolvedAt: new Date() })
			.where(and(eq(appErrorLogs.id, id), eq(appErrorLogs.source, 'media')));
		return { success: true, message: 'Запись отмечена как решённая' };
	},
	deleteUnavailable: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await db
			.delete(appErrorLogs)
			.where(and(eq(appErrorLogs.id, id), eq(appErrorLogs.source, 'media')));
		return { success: true, message: 'Запись удалена' };
	}
};
