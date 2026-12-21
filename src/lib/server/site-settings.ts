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
	/** When false, community broadcast covers may only be picked from existing R2 images. */
	broadcastCoverUploads: boolean;
	/**
	 * Warm the offline page/media cache for every visitor, not only for the
	 * installed PWA. Off by default: a regular tab must not download the whole
	 * offline manifest unless the admin opts in.
	 */
	offlineWarmAll: boolean;
	/** Test-mode switch: allows community members to propose chapter timecodes & illustration timings. */
	timecodeSubmissionsEnabled: boolean;
	/** Who can propose timecodes when enabled: 'all' (except blacklist) or 'whitelist' only. */
	timecodeSubmissionsAccessMode: 'all' | 'whitelist';
	/** Hide previous/next chapter buttons in the compact player and mobile drawer. */
	hideChapterNavButtons: boolean;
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
	broadcastCreateAll: false,
	broadcastCoverUploads: true,
	offlineWarmAll: false,
	timecodeSubmissionsEnabled: false,
	timecodeSubmissionsAccessMode: 'all',
	hideChapterNavButtons: false
};

export interface CompletionAudioSettings {
	enabled: boolean;
	url: string;
}

export const DEFAULT_COMPLETION_AUDIO_SETTINGS: CompletionAudioSettings = {
	enabled: false,
	url: ''
};

function cleanAudioUrl(value: unknown): string {
	if (typeof value !== 'string') return '';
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
	const url = cleanAudioUrl(row.url);
	// The old default pointed at a file that did not exist yet; it is a regular
	// R2 object now, so a deliberately picked URL must not be dropped here.
	return {
		enabled: row.enabled !== false && url !== '',
		url
	};
}

const completionAudioCache = createSettingsCache<CompletionAudioSettings>({
	key: 'completion-audio',
	normalize: normalizeCompletionAudioSettings,
	fallback: () => ({ ...DEFAULT_COMPLETION_AUDIO_SETTINGS }),
	clone: (value) => ({ ...value })
});

export function loadCompletionAudioSettings(force = false): Promise<CompletionAudioSettings> {
	return completionAudioCache.load(force);
}

export function saveCompletionAudioSettings(
	input: CompletionAudioSettings
): Promise<CompletionAudioSettings> {
	return completionAudioCache.save(input);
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

interface SettingsCacheOptions<T> {
	key: string;
	normalize: (value: unknown) => T;
	fallback: () => T;
	clone: (value: T) => T;
	fromStored?: (value: unknown) => unknown;
	toStored?: (value: T) => unknown;
	afterLoad?: (value: T) => void;
}

function createSettingsCache<T>(options: SettingsCacheOptions<T>) {
	let cached: { value: T; expiresAt: number } | null = null;
	return {
		async load(force = false): Promise<T> {
			if (!force && cached && cached.expiresAt > Date.now()) return options.clone(cached.value);
			const [row] = await db
				.select()
				.from(siteSettings)
				.where(eq(siteSettings.key, options.key))
				.limit(1);
			const value = row
				? options.normalize(options.fromStored ? options.fromStored(row.value) : row.value)
				: options.fallback();
			options.afterLoad?.(value);
			cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
			return options.clone(value);
		},
		async save(input: T): Promise<T> {
			const value = options.normalize(input);
			const stored = options.toStored ? options.toStored(value) : { ...value };
			await db
				.insert(siteSettings)
				.values({ key: options.key, value: stored as Record<string, unknown> })
				.onConflictDoUpdate({
					target: siteSettings.key,
					set: { value: stored as Record<string, unknown>, updatedAt: new Date() }
				});
			options.afterLoad?.(value);
			cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
			return options.clone(value);
		},
		invalidate(): void {
			cached = null;
		}
	};
}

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

const mediaSettingsCache = createSettingsCache<MediaSettings>({
	key: 'media',
	normalize: normalizeMediaSettings,
	fallback: () => ({ ...DEFAULT_MEDIA_SETTINGS }),
	clone: (value) => ({ ...value }),
	afterLoad: (value) => {
		// Dev may have its own R2 bucket without a public custom domain. Override
		// only the direct base (not the admin toggle), so the "Через сайт" switch
		// continues to work; an empty value makes media use /api/media.
		const directBaseOverride = process.env.MEDIA_DIRECT_BASE_URL;
		if (directBaseOverride !== undefined) value.mediaDirectBaseUrl = directBaseOverride.trim();
	}
});

export function loadMediaSettings(force = false): Promise<MediaSettings> {
	return mediaSettingsCache.load(force);
}

export function saveMediaSettings(input: MediaSettings): Promise<MediaSettings> {
	return mediaSettingsCache.save(input);
}

export function invalidateMediaSettingsCache(): void {
	mediaSettingsCache.invalidate();
}

const mirrorsCache = createSettingsCache<SiteMirror[]>({
	key: 'mirrors',
	normalize: normalizeMirrors,
	fallback: () => structuredClone(DEFAULT_SITE_MIRRORS),
	clone: (value) => structuredClone(value),
	fromStored: (value) =>
		value && typeof value === 'object' && 'mirrors' in value
			? (value as { mirrors?: unknown }).mirrors
			: value,
	toStored: (value) => ({ mirrors: value }),
	afterLoad: (mirrors) => {
		const primaryHost = cleanHost(process.env.PRIMARY_FILES_HOST);
		const ruHost = cleanHost(process.env.RU_FILES_HOST);
		for (const mirror of mirrors) {
			if (primaryHost && mirror.autoRole === 'default') {
				mirror.host = primaryHost;
				mirror.description = `${primaryHost} (основной CDN)`;
			}
			if (ruHost && mirror.autoRole === 'ru') {
				mirror.host = ruHost;
				mirror.description = `${ruHost} (RU-прокси)`;
			}
		}
	}
});

export function loadMirrors(force = false): Promise<SiteMirror[]> {
	return mirrorsCache.load(force);
}

export async function saveMirrors(input: unknown): Promise<SiteMirror[]> {
	return mirrorsCache.save(normalizeMirrors(input));
}

export function invalidateMirrorsCache(): void {
	mirrorsCache.invalidate();
}

export const UPLOAD_MIN_MB = 1;
export const UPLOAD_MAX_MB = 2048;

export interface UploadSettings {
	imageMaxBytes: number;
	audioMaxBytes: number;
	videoMaxBytes: number;
	documentMaxBytes: number;
}

export const DEFAULT_UPLOAD_SETTINGS: UploadSettings = {
	imageMaxBytes: 15 * 1024 * 1024,
	audioMaxBytes: 500 * 1024 * 1024,
	videoMaxBytes: 100 * 1024 * 1024,
	documentMaxBytes: 25 * 1024 * 1024
};

function normalizeUploadBytes(value: unknown, fallback: number): number {
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) return fallback;
	return Math.min(
		UPLOAD_MAX_MB * 1024 * 1024,
		Math.max(UPLOAD_MIN_MB * 1024 * 1024, Math.floor(parsed))
	);
}

export function normalizeUploadSettings(value: unknown): UploadSettings {
	const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	return {
		imageMaxBytes: normalizeUploadBytes(row.imageMaxBytes, DEFAULT_UPLOAD_SETTINGS.imageMaxBytes),
		audioMaxBytes: normalizeUploadBytes(row.audioMaxBytes, DEFAULT_UPLOAD_SETTINGS.audioMaxBytes),
		videoMaxBytes: normalizeUploadBytes(row.videoMaxBytes, DEFAULT_UPLOAD_SETTINGS.videoMaxBytes),
		documentMaxBytes: normalizeUploadBytes(
			row.documentMaxBytes,
			DEFAULT_UPLOAD_SETTINGS.documentMaxBytes
		)
	};
}

const uploadSettingsCache = createSettingsCache<UploadSettings>({
	key: 'uploads',
	normalize: normalizeUploadSettings,
	fallback: () => ({ ...DEFAULT_UPLOAD_SETTINGS }),
	clone: (value) => ({ ...value })
});

export function loadUploadSettings(force = false): Promise<UploadSettings> {
	return uploadSettingsCache.load(force);
}

export function saveUploadSettings(input: UploadSettings): Promise<UploadSettings> {
	return uploadSettingsCache.save(input);
}

export function invalidateUploadSettingsCache(): void {
	uploadSettingsCache.invalidate();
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
		broadcastCreateAll: row.broadcastCreateAll === true,
		broadcastCoverUploads: row.broadcastCoverUploads !== false,
		offlineWarmAll: row.offlineWarmAll === true,
		timecodeSubmissionsEnabled: row.timecodeSubmissionsEnabled === true,
		timecodeSubmissionsAccessMode:
			row.timecodeSubmissionsAccessMode === 'whitelist' ? 'whitelist' : 'all',
		hideChapterNavButtons: row.hideChapterNavButtons === true
	};
}

const featureSettingsCache = createSettingsCache<FeatureSettings>({
	key: 'features',
	normalize: normalizeFeatureSettings,
	fallback: () => ({ ...DEFAULT_FEATURE_SETTINGS }),
	clone: (value) => ({ ...value })
});

export function loadFeatureSettings(force = false): Promise<FeatureSettings> {
	return featureSettingsCache.load(force);
}

export function saveFeatureSettings(input: FeatureSettings): Promise<FeatureSettings> {
	return featureSettingsCache.save(input);
}

export function invalidateFeatureSettingsCache(): void {
	featureSettingsCache.invalidate();
}
