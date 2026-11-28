import { json, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { sharedClips } from '$lib/server/db/schema';

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	const id = params.id?.trim();
	if (!id) {
		return json({ error: 'ID не указан' }, { status: 400 });
	}

	const [clip] = await db
		.select({ id: sharedClips.id, userId: sharedClips.userId })
		.from(sharedClips)
		.where(eq(sharedClips.id, id))
		.limit(1);

	if (!clip) {
		return json({ error: 'Фрагмент не найден' }, { status: 404 });
	}

	if (clip.userId !== locals.user.id && locals.user.role !== 'admin') {
		return json({ error: 'Недостаточно прав' }, { status: 403 });
	}

	await db.delete(sharedClips).where(eq(sharedClips.id, id));
	return json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
