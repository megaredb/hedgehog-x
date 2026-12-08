import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { listeningProgress } from '$lib/server/db/schema';
import { createRateLimiter } from '$lib/server/rate-limit';
import type { RequestHandler } from './$types';

const limiter = createRateLimiter(10, 60_000);

export const POST: RequestHandler = async ({ locals }) => {
	const user = locals.user;
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!limiter.allow(user.id)) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'private, no-store' } }
		);
	}

	await db.delete(listeningProgress).where(eq(listeningProgress.userId, user.id));
	return json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
