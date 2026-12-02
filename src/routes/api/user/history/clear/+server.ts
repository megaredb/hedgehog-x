import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { listeningHistory } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals }) => {
	const user = locals.user;
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	await db.delete(listeningHistory).where(eq(listeningHistory.userId, user.id));
	return json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
