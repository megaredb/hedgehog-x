import type { UserPreferencesPatch } from '$lib/shared/settings/preferences';

/** Flush priority understood by the sync engine. */
export type PreferencesPatchTier = 'fast' | 'playback';

export interface PreferencesPatchOptions {
	immediate?: boolean;
	tier?: PreferencesPatchTier;
}

export type PreferencesPatchSink = (
	patch: UserPreferencesPatch,
	options?: PreferencesPatchOptions
) => void | Promise<unknown>;

const MAX_PENDING_PATCHES = 50;

let sink: PreferencesPatchSink | null = null;
let pending: Array<{ patch: UserPreferencesPatch; options?: PreferencesPatchOptions }> = [];

/**
 * Connects the preference sync queue to UI producers. `preferencesSync` calls this
 * once when the client service graph is evaluated.
 */
export function setPreferencesPatchSink(next: PreferencesPatchSink | null): void {
	sink = next;
	if (!sink) return;
	const queued = pending;
	pending = [];
	for (const item of queued) {
		void Promise.resolve()
			.then(() => sink?.(item.patch, item.options))
			.catch(() => {});
	}
}

/**
 * Publishes a local preference change without importing the sync service from
 * UI stores (keeps the module graph acyclic, see FSD-05). Patches produced
 * before the sync service is loaded are delivered once its sink registers.
 */
export function publishPreferencesPatch(
	patch: UserPreferencesPatch,
	options?: PreferencesPatchOptions
): void {
	if (sink) {
		void Promise.resolve()
			.then(() => sink?.(patch, options))
			.catch(() => {});
		return;
	}
	pending.push({ patch, options });
	if (pending.length > MAX_PENDING_PATCHES) pending.shift();
}
