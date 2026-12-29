import { json, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db';
import { parseJsonBody } from '$lib/server/validation';

const privacySchema = z
	.object({
		showInDonorsList: z.boolean().optional(),
		anonymousInDonorsList: z.boolean().optional(),
		showDonationAmount: z.boolean().optional()
	})
	.refine(
		(data) =>
			data.showInDonorsList !== undefined ||
			data.anonymousInDonorsList !== undefined ||
			data.showDonationAmount !== undefined,
		'Нет полей для обновления'
	);

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	const parsed = await parseJsonBody(request, privacySchema, 'Некорректный формат данных');
	if (!parsed.ok) return parsed.response;

	const updates: Partial<typeof user.$inferInsert> = {};
	if (parsed.data.anonymousInDonorsList === true) {
		updates.anonymousInDonorsList = true;
		updates.showInDonorsList = false;
		updates.showDonationAmount = false;
	} else {
		if (parsed.data.anonymousInDonorsList === false) updates.anonymousInDonorsList = false;
		if (parsed.data.showInDonorsList !== undefined) {
			updates.showInDonorsList = parsed.data.showInDonorsList;
			if (parsed.data.showInDonorsList) updates.anonymousInDonorsList = false;
		}
		if (parsed.data.showDonationAmount !== undefined) {
			updates.showDonationAmount = parsed.data.showDonationAmount;
			if (parsed.data.showDonationAmount) updates.anonymousInDonorsList = false;
		}
	}

	const [updated] = await db
		.update(user)
		.set(updates)
		.where(eq(user.id, locals.user.id))
		.returning({
			showInDonorsList: user.showInDonorsList,
			anonymousInDonorsList: user.anonymousInDonorsList,
			showDonationAmount: user.showDonationAmount
		});

	return json(
		{
			ok: true,
			showInDonorsList: updated?.showInDonorsList ?? true,
			anonymousInDonorsList: updated?.anonymousInDonorsList ?? false,
			showDonationAmount: updated?.showDonationAmount ?? false
		},
		{
			headers: {
				'Cache-Control': 'private, no-store'
			}
		}
	);
};
