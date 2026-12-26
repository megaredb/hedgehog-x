import { json } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts } from '$lib/server/db';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';
import {
	loadBroadcastCreationOptions,
	loadBroadcastEditingState
} from '$lib/server/broadcasts-new-page';
import type { RequestHandler } from './$types';

const noStore = { 'Cache-Control': 'private, no-store' };

export const GET: RequestHandler = async ({ locals, url }) => {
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
	const editId = url.searchParams.get('edit');
	const editing = editId
		? await loadBroadcastEditingState(editId, currentUser.id, options.library)
		: null;
	if (editId && !editing) {
		return json({ error: 'Трансляция не найдена' }, { status: 404, headers: noStore });
	}
	return json(
		{ ...options, editing, hasActive: editId ? false : Boolean(active) },
		{ headers: noStore }
	);
};
