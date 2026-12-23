import { and, count, desc, eq, isNotNull, isNull, type SQL } from 'drizzle-orm';
import { fail, type Actions } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { appErrorLogs } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { isAdminRole, requireAdmin, requireFullAdmin } from '$lib/server/admin';
import { clampPage } from '$lib/utils/pagination';
import { sanitizeDisplayName } from '$lib/utils/display-name';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 25;
const VALID_SOURCES = new Set(['all', 'server', 'client', 'media']);
const VALID_STATUSES = new Set(['open', 'resolved', 'all']);

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);

	const rawSource = url.searchParams.get('source') ?? 'all';
	const rawStatus = url.searchParams.get('status') ?? 'open';
	const source = VALID_SOURCES.has(rawSource) ? rawSource : 'all';
	const status = VALID_STATUSES.has(rawStatus) ? rawStatus : 'open';

	const conditions: SQL[] = [];
	if (source === 'server' || source === 'client' || source === 'media') {
		conditions.push(eq(appErrorLogs.source, source));
	}
	if (status === 'open') {
		conditions.push(isNull(appErrorLogs.resolvedAt));
	} else if (status === 'resolved') {
		conditions.push(isNotNull(appErrorLogs.resolvedAt));
	}
	const where = conditions.length > 0 ? and(...conditions) : undefined;

	const [
		[filteredCountRow],
		[openRow],
		[serverOpenRow],
		[clientOpenRow],
		[mediaOpenRow],
		[resolvedRow]
	] = await Promise.all([
		db.select({ count: count() }).from(appErrorLogs).where(where),
		db.select({ count: count() }).from(appErrorLogs).where(isNull(appErrorLogs.resolvedAt)),
		db
			.select({ count: count() })
			.from(appErrorLogs)
			.where(and(isNull(appErrorLogs.resolvedAt), eq(appErrorLogs.source, 'server'))),
		db
			.select({ count: count() })
			.from(appErrorLogs)
			.where(and(isNull(appErrorLogs.resolvedAt), eq(appErrorLogs.source, 'client'))),
		db
			.select({ count: count() })
			.from(appErrorLogs)
			.where(and(isNull(appErrorLogs.resolvedAt), eq(appErrorLogs.source, 'media'))),
		db.select({ count: count() }).from(appErrorLogs).where(isNotNull(appErrorLogs.resolvedAt))
	]);

	const totalItems = Number(filteredCountRow?.count ?? 0);
	const currentPage = clampPage(Number(url.searchParams.get('page') ?? 1), totalItems, PAGE_SIZE);
	const offset = (currentPage - 1) * PAGE_SIZE;

	const rows = await db
		.select({
			id: appErrorLogs.id,
			source: appErrorLogs.source,
			level: appErrorLogs.level,
			message: appErrorLogs.message,
			stack: appErrorLogs.stack,
			route: appErrorLogs.route,
			url: appErrorLogs.url,
			method: appErrorLogs.method,
			status: appErrorLogs.status,
			userId: appErrorLogs.userId,
			userAgent: appErrorLogs.userAgent,
			occurrences: appErrorLogs.occurrences,
			firstSeenAt: appErrorLogs.firstSeenAt,
			lastSeenAt: appErrorLogs.lastSeenAt,
			resolvedAt: appErrorLogs.resolvedAt,
			userName: user.name,
			userCustomName: user.customName
		})
		.from(appErrorLogs)
		.leftJoin(user, eq(user.id, appErrorLogs.userId))
		.where(where)
		.orderBy(desc(appErrorLogs.lastSeenAt))
		.limit(PAGE_SIZE)
		.offset(offset);

	return {
		logs: rows.map((row) => ({
			...row,
			userName: row.userId ? sanitizeDisplayName(row.userCustomName?.trim() || row.userName) : null
		})),
		totalItems,
		currentPage,
		pageSize: PAGE_SIZE,
		filters: { source, status },
		counts: {
			open: Number(openRow?.count ?? 0),
			serverOpen: Number(serverOpenRow?.count ?? 0),
			clientOpen: Number(clientOpenRow?.count ?? 0),
			mediaOpen: Number(mediaOpenRow?.count ?? 0),
			resolved: Number(resolvedRow?.count ?? 0)
		},
		isFullAdmin: isAdminRole(locals.user?.role)
	};
};

export const actions: Actions = {
	resolve: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await db.update(appErrorLogs).set({ resolvedAt: new Date() }).where(eq(appErrorLogs.id, id));
		return { success: true, message: 'Ошибка отмечена как решённая' };
	},
	reopen: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await db.update(appErrorLogs).set({ resolvedAt: null }).where(eq(appErrorLogs.id, id));
		return { success: true, message: 'Ошибка возвращена в открытые' };
	},
	deleteOne: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		if (!id) return fail(400, { error: 'Не указан идентификатор записи' });
		await db.delete(appErrorLogs).where(eq(appErrorLogs.id, id));
		return { success: true, message: 'Запись удалена' };
	},
	clearResolved: async ({ locals }) => {
		requireFullAdmin(locals);
		await db.delete(appErrorLogs).where(isNotNull(appErrorLogs.resolvedAt));
		return { success: true, message: 'Решённые ошибки удалены' };
	},
	clearAll: async ({ locals }) => {
		requireFullAdmin(locals);
		await db.delete(appErrorLogs);
		return { success: true, message: 'Журнал ошибок очищен' };
	}
};
