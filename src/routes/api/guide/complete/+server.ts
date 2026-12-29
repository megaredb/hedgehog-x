import { json } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db';

export const POST = async ({ locals }: { locals: App.Locals }) => {
	if (!locals.user) {
		return json(
			{ error: 'Требуется авторизация' },
			{ status: 401, headers: { 'cache-control': 'private, no-store' } }
		);
	}
	if (!locals.user.guideCompletedAt) {
		await db
			.update(user)
			.set({ guideCompletedAt: new Date() })
			.where(and(eq(user.id, locals.user.id), isNull(user.guideCompletedAt)));
	}
	return json({ completed: true }, { headers: { 'cache-control': 'private, no-store' } });
};
