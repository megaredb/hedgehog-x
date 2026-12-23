import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import { StorageValidationError, deleteFromStorage, uploadImage } from '$lib/server/storage/r2';
import { maybeDeleteUnusedAvatar } from '$lib/server/storage/r2-orphans';
import { loadUploadSettings } from '$lib/server/site-settings';
import { sanitizeDisplayName } from '$lib/shared/lib/utils/display-name';
import { createRateLimiter } from '$lib/server/rate-limit';
import type { RequestHandler } from './$types';

const profileRateLimiter = createRateLimiter(15, 10 * 60_000, { maxEntries: 2_000 });

const MAX_NAME_LENGTH = 80;
const RESERVED_NAMES = new Set([
	'администратор',
	'администрация',
	'admin',
	'moderator',
	'модератор',
	'hedgehog',
	'hedgehog.inc',
	'поддержка',
	'support',
	'владелец',
	'owner'
]);

export const POST: RequestHandler = async ({ request, locals }) => {
	const current = locals.user;
	if (!current) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!profileRateLimiter.allow(current.id)) {
		return json({ error: 'Слишком много обновлений профиля. Попробуйте позже.' }, { status: 429 });
	}

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return json({ error: 'Invalid form data' }, { status: 400 });
	}

	const rawName = sanitizeDisplayName(form.get('name'), '');
	if (rawName.length > MAX_NAME_LENGTH) {
		return json({ error: `Имя не длиннее ${MAX_NAME_LENGTH} символов` }, { status: 400 });
	}
	if (rawName && RESERVED_NAMES.has(rawName.toLowerCase())) {
		return json({ error: 'Это имя зарезервировано' }, { status: 400 });
	}

	const customName = rawName || null;
	let customAvatar: string | null | undefined;
	let uploadedAvatarKey: string | null = null;
	const avatar = form.get('avatar');
	const removeAvatar = String(form.get('removeAvatar') ?? '') === 'true';

	if (avatar instanceof File && avatar.size > 0) {
		const limits = await loadUploadSettings().catch(() => ({ imageMaxBytes: 15 * 1024 * 1024 }));
		if (avatar.size > limits.imageMaxBytes) {
			return json(
				{ error: 'Аватар больше ' + Math.round(limits.imageMaxBytes / 1024 / 1024) + ' МБ' },
				{ status: 413 }
			);
		}
		try {
			const uploaded = await uploadImage(Buffer.from(await avatar.arrayBuffer()), {
				folder: 'avatars',
				filenamePrefix: current.id,
				maxBytes: limits.imageMaxBytes
			});
			customAvatar = uploaded.url;
			uploadedAvatarKey = uploaded.key;
		} catch (error) {
			if (error instanceof StorageValidationError) {
				return json({ error: error.message }, { status: 400 });
			}
			return json({ error: 'Не удалось загрузить аватар' }, { status: 500 });
		}
	} else if (removeAvatar) {
		customAvatar = null;
	}

	const [existingUser] =
		customAvatar !== undefined
			? await db
					.select({ customAvatar: user.customAvatar })
					.from(user)
					.where(eq(user.id, current.id))
					.limit(1)
			: [];

	const update: { customName: string | null; customAvatar?: string | null } = { customName };
	if (customAvatar !== undefined) update.customAvatar = customAvatar;
	try {
		await db.update(user).set(update).where(eq(user.id, current.id));
	} catch (error) {
		if (uploadedAvatarKey) {
			await deleteFromStorage(uploadedAvatarKey).catch(() => {});
		}
		throw error;
	}

	if (
		customAvatar !== undefined &&
		existingUser?.customAvatar &&
		existingUser.customAvatar !== customAvatar
	) {
		await maybeDeleteUnusedAvatar(existingUser.customAvatar, current.id);
	}

	return json({ ok: true, customName, customAvatar: customAvatar ?? null });
};
