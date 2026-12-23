import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { siteSettings } from '$lib/server/db/schema';
import {
	normalizeTelegramButtonSettings,
	validateTelegramButtonSettings,
	type TelegramButtonSettings
} from '$lib/entities/notification/telegram-buttons';

export const TELEGRAM_BUTTON_SETTINGS_KEY = 'telegram-buttons';

export async function loadTelegramButtonSettings(): Promise<TelegramButtonSettings> {
	const [row] = await db
		.select({ value: siteSettings.value })
		.from(siteSettings)
		.where(eq(siteSettings.key, TELEGRAM_BUTTON_SETTINGS_KEY))
		.limit(1);
	return normalizeTelegramButtonSettings(row?.value);
}

export async function saveTelegramButtonSettings(raw: unknown): Promise<TelegramButtonSettings> {
	const parsed = validateTelegramButtonSettings(raw);
	if (!parsed.ok) throw new Error(parsed.error);
	await db
		.insert(siteSettings)
		.values({ key: TELEGRAM_BUTTON_SETTINGS_KEY, value: { ...parsed.settings } })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: { ...parsed.settings }, updatedAt: new Date() }
		});
	return parsed.settings;
}
