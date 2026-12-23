import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { siteSettings } from '$lib/server/db/schema';

export const SETTINGS_CACHE_TTL_MS = 15_000;

export interface SettingsCacheOptions<T> {
	key: string;
	normalize: (value: unknown) => T;
	fallback: () => T;
	clone: (value: T) => T;
	fromStored?: (value: unknown) => unknown;
	toStored?: (value: T) => unknown;
	afterLoad?: (value: T) => void;
	/** Test seams; by default the `site_settings` row for `key` is used. */
	read?: () => Promise<unknown>;
	write?: (stored: unknown) => Promise<void>;
	ttlMs?: number;
	now?: () => number;
}

async function readSettingsRow(key: string): Promise<unknown> {
	const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
	return row?.value;
}

async function writeSettingsRow(key: string, value: unknown): Promise<void> {
	const stored = value as Record<string, unknown>;
	await db
		.insert(siteSettings)
		.values({ key, value: stored })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: stored, updatedAt: new Date() }
		});
}

/** One TTL cache for site-settings-backed values (ads, features, mirrors, uploads, ...). */
export function createSettingsCache<T>(options: SettingsCacheOptions<T>) {
	const ttlMs = options.ttlMs ?? SETTINGS_CACHE_TTL_MS;
	const now = options.now ?? Date.now;
	const read = options.read ?? (() => readSettingsRow(options.key));
	const write = options.write ?? ((stored: unknown) => writeSettingsRow(options.key, stored));
	let cached: { value: T; expiresAt: number } | null = null;
	return {
		async load(force = false): Promise<T> {
			if (!force && cached && cached.expiresAt > now()) return options.clone(cached.value);
			const stored = await read();
			const value =
				stored !== undefined
					? options.normalize(options.fromStored ? options.fromStored(stored) : stored)
					: options.fallback();
			options.afterLoad?.(value);
			cached = { value, expiresAt: now() + ttlMs };
			return options.clone(value);
		},
		async save(input: unknown): Promise<T> {
			const value = options.normalize(input);
			const stored = options.toStored ? options.toStored(value) : { ...value };
			await write(stored);
			options.afterLoad?.(value);
			cached = { value, expiresAt: now() + ttlMs };
			return options.clone(value);
		},
		invalidate(): void {
			cached = null;
		}
	};
}
