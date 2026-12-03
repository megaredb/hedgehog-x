import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { siteSettings } from '$lib/server/db/schema';
import { cloneDefaultAdSettings, normalizeAdSettings } from '$lib/ads/selector';
import type { AdSettings } from '$lib/ads/types';

const CACHE_TTL_MS = 15_000;
let adsCached: { value: AdSettings; expiresAt: number } | null = null;

export async function loadAdSettings(force = false): Promise<AdSettings> {
	if (!force && adsCached && adsCached.expiresAt > Date.now()) {
		return structuredClone(adsCached.value);
	}
	const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, 'ads')).limit(1);
	const value = row ? normalizeAdSettings(row.value) : cloneDefaultAdSettings();
	adsCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return structuredClone(value);
}

export async function saveAdSettings(input: unknown): Promise<AdSettings> {
	const value = normalizeAdSettings(input);
	await db
		.insert(siteSettings)
		.values({ key: 'ads', value: { ...value } })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: { ...value }, updatedAt: new Date() }
		});
	adsCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return structuredClone(value);
}

export function invalidateAdSettingsCache(): void {
	adsCached = null;
}
