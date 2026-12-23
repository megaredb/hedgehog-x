import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { normalizeTimecodeAccess } from '$lib/entities/moment/access';

export type SetTimecodeAccessResult =
	{ ok: true; message: string } | { ok: false; status: 400 | 404; error: string };

const ACCESS_COPY = {
	whitelist: {
		message: 'Пользователь добавлен в белый список таймкодов',
		title: 'Вам открыт доступ к предложению таймкодов',
		body: 'Теперь вы можете предлагать таймкоды и моменты.'
	},
	blacklist: {
		message: 'Пользователь добавлен в чёрный список таймкодов',
		title: 'Доступ к предложению таймкодов ограничен',
		body: 'Отправка предложений таймкодов ограничена администратором.'
	},
	default: {
		message: 'Доступ к таймкодам сброшен на обычный',
		title: 'Доступ к предложению таймкодов изменён',
		body: 'Применены стандартные правила доступа к предложению таймкодов.'
	}
} as const;

/** One server operation for both admin/users and admin/moments. */
export async function setUserTimecodeAccess(input: {
	userId: FormDataEntryValue | string | null;
	timecodeAccess: FormDataEntryValue | string | null;
}): Promise<SetTimecodeAccessResult> {
	const userId = String(input.userId ?? '').trim();
	if (!userId) return { ok: false, status: 400, error: 'Не указан пользователь' };

	const access = normalizeTimecodeAccess(input.timecodeAccess);
	const [existing] = await db
		.select({ id: user.id })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);
	if (!existing) return { ok: false, status: 404, error: 'Пользователь не найден' };

	await db.update(user).set({ timecodeAccess: access }).where(eq(user.id, userId));
	const copy = ACCESS_COPY[access];
	// Keep the notification stack (including SvelteKit-only env imports) out of
	// server modules loaded directly by DB tests.
	const { sendSystemNotificationToUser } = await import('$lib/server/notifications');
	await sendSystemNotificationToUser({
		userId,
		title: copy.title,
		body: copy.body,
		href: '/profile/moments'
	});
	return { ok: true, message: copy.message };
}
