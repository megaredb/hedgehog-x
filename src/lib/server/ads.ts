import { cloneDefaultAdSettings, normalizeAdSettings } from '$lib/entities/ad/selector';
import type { AdSettings } from '$lib/entities/ad/types';
import { createSettingsCache } from '$lib/server/settings-cache';

const adsSettingsCache = createSettingsCache<AdSettings>({
	key: 'ads',
	normalize: normalizeAdSettings,
	fallback: cloneDefaultAdSettings,
	clone: (value) => structuredClone(value)
});

export function loadAdSettings(force = false): Promise<AdSettings> {
	return adsSettingsCache.load(force);
}

export function saveAdSettings(input: unknown): Promise<AdSettings> {
	return adsSettingsCache.save(input);
}

export function invalidateAdSettingsCache(): void {
	adsSettingsCache.invalidate();
}
