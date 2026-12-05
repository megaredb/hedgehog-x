import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { siteSettings } from '$lib/server/db/schema';
import { DEFAULT_SITE_MIRRORS, type MirrorAutoRole, type SiteMirror } from '$lib/types/site';

export interface MediaSettings {
	mediaProxyEnabled: boolean;
	mediaDirectBaseUrl: string;
}

export const DONORS_LIMIT_MIN = 1;
export const DONORS_LIMIT_MAX = 1000;

export interface FeatureSettings {
	donorsPageEnabled: boolean;
	/** When true, the public leaderboard shows every visible donor (up to DONORS_LIMIT_MAX). */
	donorsLeaderboardUnlimited: boolean;
	/** How many places to show when the leaderboard is limited. */
	donorsLeaderboardLimit: number;
	/** When true, any signed-in user can watch broadcasts without a subscription. */
	broadcastViewAll: boolean;
	/** When true, any signed-in user can create a community broadcast. */
	broadcastCreateAll: boolean;
}

export const DEFAULT_MEDIA_SETTINGS: MediaSettings = {
	mediaProxyEnabled: false,
	mediaDirectBaseUrl: ''
};

export const DEFAULT_FEATURE_SETTINGS: FeatureSettings = {
	donorsPageEnabled: true,
	donorsLeaderboardUnlimited: false,
	donorsLeaderboardLimit: 50,
	broadcastViewAll: false,
	broadcastCreateAll: false
};

export interface CompletionAudioSettings {
	enabled: boolean;
	url: string;
}

export const DEFAULT_COMPLETION_AUDIO_SETTINGS: CompletionAudioSettings = {
	enabled: true,
	url: '/api/media/audio/volume-complete-boosty.mp3'
};

function cleanAudioUrl(value: unknown): string {
	if (typeof value !== 'string') return DEFAULT_COMPLETION_AUDIO_SETTINGS.url;
	const url = value.trim();
	if (!url) return '';
	if (url.startsWith('/api/media/')) return url.slice(0, 1024);
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
		return parsed.toString().slice(0, 1024);
	} catch {
		return '';
	}
}

export function normalizeCompletionAudioSettings(value: unknown): CompletionAudioSettings {
	const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	return {
		enabled: row.enabled !== false,
		url: cleanAudioUrl(row.url)
	};
}

let completionAudioCached: { value: CompletionAudioSettings; expiresAt: number } | null = null;

export async function loadCompletionAudioSettings(force = false): Promise<CompletionAudioSettings> {
	if (!force && completionAudioCached && completionAudioCached.expiresAt > Date.now()) {
		return { ...completionAudioCached.value };
	}
	const [row] = await db
		.select()
		.from(siteSettings)
		.where(eq(siteSettings.key, 'completion-audio'))
		.limit(1);
	const value = row
		? normalizeCompletionAudioSettings(row.value)
		: { ...DEFAULT_COMPLETION_AUDIO_SETTINGS };
	completionAudioCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return { ...value };
}

export async function saveCompletionAudioSettings(
	input: CompletionAudioSettings
): Promise<CompletionAudioSettings> {
	const value = normalizeCompletionAudioSettings(input);
	await db
		.insert(siteSettings)
		.values({ key: 'completion-audio', value: { ...value } })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: { ...value }, updatedAt: new Date() }
		});
	completionAudioCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return { ...value };
}

/** Clamps a requested leaderboard size into the supported range. */
export function normalizeDonorsLimit(
	value: unknown,
	fallback = DEFAULT_FEATURE_SETTINGS.donorsLeaderboardLimit
): number {
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) return fallback;
	return Math.min(DONORS_LIMIT_MAX, Math.max(DONORS_LIMIT_MIN, Math.floor(parsed)));
}

const CACHE_TTL_MS = 15_000;
let cached: { value: MediaSettings; expiresAt: number } | null = null;
let mirrorsCached: { value: SiteMirror[]; expiresAt: number } | null = null;
let featuresCached: { value: FeatureSettings; expiresAt: number } | null = null;

function cleanBaseUrl(value: unknown): string {
	if (typeof value !== 'string' || !value.trim()) return '';
	try {
		const url = new URL(value.trim());
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
		return url.toString().replace(/\/$/, '');
	} catch {
		return '';
	}
}

function cleanHost(value: unknown): string {
	if (typeof value !== 'string' || !value.trim()) return '';
	try {
		const url = new URL(value.trim().includes('://') ? value.trim() : `https://${value.trim()}`);
		return url.hostname.toLowerCase();
	} catch {
		return '';
	}
}

export function normalizeMediaSettings(value: unknown): MediaSettings {
	const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	return {
		mediaProxyEnabled: row.mediaProxyEnabled === true,
		mediaDirectBaseUrl: cleanBaseUrl(row.mediaDirectBaseUrl)
	};
}

function normalizeAutoRole(value: unknown): MirrorAutoRole {
	return value === 'ru' || value === 'none' || value === 'default' ? value : 'none';
}

export function normalizeMirrors(value: unknown): SiteMirror[] {
	if (!Array.isArray(value)) return structuredClone(DEFAULT_SITE_MIRRORS);
	const seen = new Set<string>();
	const mirrors = value
		.slice(0, 30)
		.map((item, index) => {
			const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
			const host = cleanHost(row.host);
			if (!host) return null;
			let id = String(row.id ?? '')
				.trim()
				.slice(0, 64);
			if (!id || seen.has(id)) id = `mirror-${index + 1}`;
			seen.add(id);
			return {
				id,
				label:
					String(row.label ?? '')
						.trim()
						.slice(0, 120) || host,
				description: String(row.description ?? '')
					.trim()
					.slice(0, 500),
				host,
				enabled: row.enabled !== false,
				autoRole: normalizeAutoRole(row.autoRole)
			};
		})
		.filter((mirror): mirror is SiteMirror => Boolean(mirror));
	return mirrors.length ? mirrors : structuredClone(DEFAULT_SITE_MIRRORS);
}

export function deriveMediaDirectBase(mirrors: SiteMirror[]): string {
	const primary =
		mirrors.find((mirror) => mirror.enabled && mirror.autoRole === 'default') ??
		mirrors.find((mirror) => mirror.enabled);
	return primary ? `https://${primary.host}` : '';
}

export function directMediaUrl(settings: MediaSettings, key: string): string | null {
	if (settings.mediaProxyEnabled || !settings.mediaDirectBaseUrl) return null;
	const encodedKey = key.split('/').map(encodeURIComponent).join('/');
	return `${settings.mediaDirectBaseUrl}/${encodedKey}`;
}

export async function loadMediaSettings(force = false): Promise<MediaSettings> {
	if (!force && cached && cached.expiresAt > Date.now()) return cached.value;
	const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, 'media')).limit(1);
	const value = row ? normalizeMediaSettings(row.value) : DEFAULT_MEDIA_SETTINGS;
	cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return value;
}

export async function saveMediaSettings(input: MediaSettings): Promise<MediaSettings> {
	const value = normalizeMediaSettings(input);
	await db
		.insert(siteSettings)
		.values({ key: 'media', value: { ...value } })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: { ...value }, updatedAt: new Date() }
		});
	cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return value;
}

export function invalidateMediaSettingsCache(): void {
	cached = null;
}

export async function loadMirrors(force = false): Promise<SiteMirror[]> {
	if (!force && mirrorsCached && mirrorsCached.expiresAt > Date.now()) {
		return structuredClone(mirrorsCached.value);
	}
	const [row] = await db
		.select()
		.from(siteSettings)
		.where(eq(siteSettings.key, 'mirrors'))
		.limit(1);
	const raw = row?.value;
	const value = normalizeMirrors(
		raw && typeof raw === 'object' && 'mirrors' in raw
			? (raw as { mirrors?: unknown }).mirrors
			: raw
	);
	mirrorsCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return structuredClone(value);
}

export async function saveMirrors(input: unknown): Promise<SiteMirror[]> {
	const value = normalizeMirrors(input);
	await db
		.insert(siteSettings)
		.values({ key: 'mirrors', value: { mirrors: value } })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: { mirrors: value }, updatedAt: new Date() }
		});
	mirrorsCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return structuredClone(value);
}

export function invalidateMirrorsCache(): void {
	mirrorsCached = null;
}

export function normalizeFeatureSettings(value: unknown): FeatureSettings {
	const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	return {
		donorsPageEnabled: row.donorsPageEnabled !== false,
		donorsLeaderboardUnlimited: row.donorsLeaderboardUnlimited === true,
		donorsLeaderboardLimit: normalizeDonorsLimit(
			row.donorsLeaderboardLimit,
			DEFAULT_FEATURE_SETTINGS.donorsLeaderboardLimit
		),
		broadcastViewAll: row.broadcastViewAll === true,
		broadcastCreateAll: row.broadcastCreateAll === true
	};
}

export async function loadFeatureSettings(force = false): Promise<FeatureSettings> {
	if (!force && featuresCached && featuresCached.expiresAt > Date.now()) {
		return { ...featuresCached.value };
	}
	const [row] = await db
		.select()
		.from(siteSettings)
		.where(eq(siteSettings.key, 'features'))
		.limit(1);
	const value = row ? normalizeFeatureSettings(row.value) : { ...DEFAULT_FEATURE_SETTINGS };
	featuresCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return { ...value };
}

export async function saveFeatureSettings(input: FeatureSettings): Promise<FeatureSettings> {
	const value = normalizeFeatureSettings(input);
	await db
		.insert(siteSettings)
		.values({ key: 'features', value: { ...value } })
		.onConflictDoUpdate({
			target: siteSettings.key,
			set: { value: { ...value }, updatedAt: new Date() }
		});
	featuresCached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
	return { ...value };
}

export function invalidateFeatureSettingsCache(): void {
	featuresCached = null;
}
