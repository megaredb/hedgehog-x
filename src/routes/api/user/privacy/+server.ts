import { json, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Некорректный JSON' }, { status: 400 });
	}

	if (!body || typeof body !== 'object') {
		return json({ error: 'Некорректный формат данных' }, { status: 400 });
	}

	const input = body as { showInDonorsList?: unknown; showDonationAmount?: unknown };
	const updates: Partial<typeof user.$inferInsert> = {};

	if (typeof input.showInDonorsList === 'boolean') {
		updates.showInDonorsList = input.showInDonorsList;
	}
	if (typeof input.showDonationAmount === 'boolean') {
		updates.showDonationAmount = input.showDonationAmount;
	}

	if (Object.keys(updates).length === 0) {
		return json({ error: 'Нет полей для обновления' }, { status: 400 });
	}

	const [updated] = await db
		.update(user)
		.set(updates)
		.where(eq(user.id, locals.user.id))
		.returning({
			showInDonorsList: user.showInDonorsList,
			showDonationAmount: user.showDonationAmount
		});

	return json(
		{
			ok: true,
			showInDonorsList: updated?.showInDonorsList ?? true,
			showDonationAmount: updated?.showDonationAmount ?? false
		},
		{
			headers: {
				'Cache-Control': 'private, no-store'
			}
		}
	);
};
