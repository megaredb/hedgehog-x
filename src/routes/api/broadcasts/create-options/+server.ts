import { json } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts } from '$lib/server/db';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';
import { loadBroadcastCreationOptions } from '$lib/server/broadcasts-new-page';
import type { RequestHandler } from './$types';

const noStore = { 'Cache-Control': 'private, no-store' };

export const GET: RequestHandler = async ({ locals }) => {
	const currentUser = locals.user;
	if (!currentUser) {
		return json({ error: 'Требуется вход' }, { status: 401, headers: noStore });
	}
	if (!(await canCreateCommunityBroadcast(currentUser.id, currentUser.role))) {
		return json({ error: 'Нужна активная подписка' }, { status: 403, headers: noStore });
	}
	const [active] = await db
		.select({ id: broadcasts.id })
		.from(broadcasts)
		.where(and(eq(broadcasts.hostUserId, currentUser.id), isNull(broadcasts.endedAt)))
		.limit(1);
	const options = await loadBroadcastCreationOptions();
	return json({ ...options, editing: null, hasActive: Boolean(active) }, { headers: noStore });
};
