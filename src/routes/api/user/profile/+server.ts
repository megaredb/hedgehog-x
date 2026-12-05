import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import { MAX_IMAGE_BYTES, StorageValidationError, uploadImage } from '$lib/server/storage/r2';
import type { RequestHandler } from './$types';

const MAX_NAME_LENGTH = 80;

export const POST: RequestHandler = async ({ request, locals }) => {
	const current = locals.user;
	if (!current) return json({ error: 'Unauthorized' }, { status: 401 });

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return json({ error: 'Invalid form data' }, { status: 400 });
	}

	const rawName = String(form.get('name') ?? '').trim();
	if (rawName.length > MAX_NAME_LENGTH) {
		return json({ error: `Имя не длиннее ${MAX_NAME_LENGTH} символов` }, { status: 400 });
	}

	const customName = rawName || null;
	let customAvatar: string | null | undefined;
	const avatar = form.get('avatar');
	const removeAvatar = String(form.get('removeAvatar') ?? '') === 'true';

	if (avatar instanceof File && avatar.size > 0) {
		if (avatar.size > MAX_IMAGE_BYTES) {
			return json({ error: 'Аватар больше 15 МБ' }, { status: 413 });
		}
		try {
			const uploaded = await uploadImage(Buffer.from(await avatar.arrayBuffer()), {
				folder: 'avatars',
				filenamePrefix: current.id
			});
			customAvatar = uploaded.url;
		} catch (error) {
			const message =
				error instanceof StorageValidationError ? error.message : 'Не удалось загрузить аватар';
			return json({ error: message }, { status: 400 });
		}
	} else if (removeAvatar) {
		customAvatar = null;
	}

	const update: { customName: string | null; customAvatar?: string | null } = { customName };
	if (customAvatar !== undefined) update.customAvatar = customAvatar;
	await db.update(user).set(update).where(eq(user.id, current.id));

	return json({ ok: true, customName, customAvatar: customAvatar ?? null });
};
