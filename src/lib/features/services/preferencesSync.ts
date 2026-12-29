import { db, type OfflineMeta, type SyncItem } from '$lib/features/offline-db';
import { getOwnerIdFrom, isMutationOwnedBy } from '$lib/features/offline-db';
import { createLogger } from '$lib/shared/lib/logger';
import {
	isValidThemePreference,
	isValidVolume,
	mergePreferencesPatches,
	normalizeLastPlayerState,
	normalizePreferencesPatch,
	NOTIFICATION_PREFERENCE_FIELD_KEYS,
	type LastPlayerState,
	type NotificationPreferenceFieldKey,
	type UserPreferencesPatch,
	type UserPreferencesRecord
} from '$lib/shared/settings';
import { isValidPlaybackRate, isValidSeekStep } from '$lib/shared/settings';
import { SIDEBAR_COLLAPSED_COOKIE, writeUiCookie } from '$lib/shared/lib/ui-cookies';
import {
	AUTO_ADVANCE_STORAGE_KEY,
	PLAYBACK_RATE_STORAGE_KEY,
	REDUCE_MOTION_STORAGE_KEY,
	SEEK_STEP_STORAGE_KEY,
	SNOWFALL_STORAGE_KEY,
	WAKE_LOCK_STORAGE_KEY
} from '$lib/shared/constants';
import { setStoredReduceMotion, setStoredSnowfall } from '$lib/shared/settings';
import { syncEngine, type SyncFlushTier } from '$lib/features/services/syncEngine';
import { nextMonotonicTimestamp } from '$lib/features/services/syncQueueCompaction';
import { compareSyncQueueOrder } from './syncQueueFormat';
import { setPreferencesPatchSink } from '$lib/shared/lib/preferencesBridge';

const log = createLogger('PreferencesSync');
const PREF_ACTION = 'UPDATE_PREFERENCES' as const;
const SIDEBAR_STORAGE_KEY = 'hedgehog:sidebar_collapsed';
const FLUSH_DEBOUNCE_MS = 600;

export interface PreferencesSyncDb {
	meta: {
		get(key: string): Promise<OfflineMeta | undefined>;
	};
	syncQueue: {
		add(item: SyncItem): Promise<unknown>;
		update?(id: number, changes: Partial<SyncItem>): Promise<unknown>;
		where(index: 'action'): {
			equals(value: string): {
				toArray(): Promise<SyncItem[]>;
			};
		};
		bulkDelete(keys: number[]): Promise<void>;
	};
}

export interface PreferencesAppliers {
	applyTheme?: (theme: 'light' | 'dark' | 'system') => void | Promise<void>;
	applySidebarCollapsed?: (collapsed: boolean) => void | Promise<void>;
	applyReduceMotion?: (enabled: boolean) => void | Promise<void>;
	applyAudioPreferences?: (prefs: Partial<UserPreferencesRecord>) => void | Promise<void>;
	applyLastPlayerState?: (state: LastPlayerState) => void | Promise<void>;
	applyNotificationPreferences?: (
		prefs: Partial<Record<NotificationPreferenceFieldKey, boolean>>
	) => void | Promise<void>;
}

function canSyncNetwork(): boolean {
	return typeof window !== 'undefined' && syncEngine.isNetworkAvailable();
}

export function createPreferencesSync(
	database: PreferencesSyncDb = db as unknown as PreferencesSyncDb,
	appliers?: PreferencesAppliers
) {
	const isDefaultDb = database === (db as unknown as PreferencesSyncDb);
	let activeFlush: Promise<number> | null = null;
	let debounceTimer: ReturnType<typeof setTimeout> | null = null;

	function clearPendingTimer(): void {
		if (debounceTimer) {
			clearTimeout(debounceTimer);
			debounceTimer = null;
		}
		if (isDefaultDb) syncEngine.clearScheduledTimers();
	}

	async function flushInternal(fetchFn: typeof fetch): Promise<number> {
		if (isDefaultDb) {
			const res = await syncEngine.flushUserMutations(fetchFn);
			return res.synced;
		}

		const ownerUserId = await getOwnerIdFrom(database);
		if (!ownerUserId) return 0;

		const items = (await database.syncQueue.where('action').equals(PREF_ACTION).toArray())
			.filter((item) => isMutationOwnedBy(item, ownerUserId))
			.sort(compareSyncQueueOrder);

		if (items.length === 0) return 0;

		const patches: UserPreferencesPatch[] = [];
		const processedIds: number[] = [];
		const invalidIds: number[] = [];

		for (const item of items) {
			const patch = normalizePreferencesPatch(item.payload, item.timestamp);
			if (patch) {
				patches.push(patch);
				if (item.id !== undefined) processedIds.push(item.id);
			} else if (item.id !== undefined) {
				invalidIds.push(item.id);
			}
		}

		const merged = mergePreferencesPatches(patches);
		if (!merged) {
			if (invalidIds.length > 0) await database.syncQueue.bulkDelete(invalidIds);
			return 0;
		}

		let res: Response;
		try {
			res = await fetchFn('/api/user/sync', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ preferencesUpdate: merged })
			});
		} catch (error) {
			log.info('Preferences sync postponed (offline).', error);
			return 0;
		}

		if (!res.ok) {
			if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) {
				log.warn('Dropping invalid preferences update after HTTP ' + res.status);
				await database.syncQueue.bulkDelete([...processedIds, ...invalidIds]);
			}
			return 0;
		}

		const toDelete = [...processedIds, ...invalidIds];
		if (toDelete.length > 0) await database.syncQueue.bulkDelete(toDelete);
		return patches.length;
	}

	function flushPreferencesQueue(fetchFn: typeof fetch = fetch): Promise<number> {
		if (debounceTimer) {
			clearTimeout(debounceTimer);
			debounceTimer = null;
		}
		if (isDefaultDb) {
			return syncEngine.flushUserMutations(fetchFn).then((r) => r.synced);
		}
		if (!canSyncNetwork() && fetchFn === fetch) return Promise.resolve(0);
		if (activeFlush) return activeFlush;
		activeFlush = flushInternal(fetchFn).finally(() => {
			activeFlush = null;
		});
		return activeFlush;
	}

	async function enqueuePreferencesUpdate(
		rawPatch: UserPreferencesPatch,
		options: { immediate?: boolean; tier?: SyncFlushTier } = {}
	): Promise<boolean> {
		if (typeof window === 'undefined' && isDefaultDb) {
			return false;
		}
		const patch = normalizePreferencesPatch(rawPatch);
		if (!patch) return false;

		try {
			const ownerUserId = await getOwnerIdFrom(database);
			if (isDefaultDb) {
				return await syncEngine.enqueuePreferences(patch, ownerUserId, options);
			}

			// Compact in-place when injected mock DB supports update().
			if (typeof database.syncQueue.update === 'function') {
				const owned = (await database.syncQueue.where('action').equals(PREF_ACTION).toArray())
					.filter((item) => isMutationOwnedBy(item, ownerUserId))
					.sort(compareSyncQueueOrder);
				const existingPatches = owned
					.map((item) => normalizePreferencesPatch(item.payload, item.timestamp))
					.filter((p): p is UserPreferencesPatch => p !== null);
				const merged = mergePreferencesPatches([...existingPatches, patch]) ?? patch;
				const [first, ...rest] = owned;
				const maxPrevTs = owned.reduce((acc, item) => Math.max(acc, item.timestamp ?? 0), 0);
				const nextTs = nextMonotonicTimestamp(
					merged.updatedAt ?? Date.now(),
					maxPrevTs || undefined
				);
				if (first?.id !== undefined) {
					await database.syncQueue.update(first.id, { payload: merged, timestamp: nextTs });
					const dupIds = rest.map((r) => r.id).filter((id): id is number => id !== undefined);
					if (dupIds.length > 0) await database.syncQueue.bulkDelete(dupIds);
				} else {
					await database.syncQueue.add({
						action: PREF_ACTION,
						payload: merged,
						timestamp: nextTs,
						ownerUserId
					});
				}
			} else {
				await database.syncQueue.add({
					action: PREF_ACTION,
					payload: patch,
					timestamp: patch.updatedAt ?? Date.now(),
					ownerUserId
				});
			}

			if (options.immediate) {
				void flushPreferencesQueue();
			} else if (canSyncNetwork()) {
				if (debounceTimer) clearTimeout(debounceTimer);
				debounceTimer = setTimeout(() => {
					debounceTimer = null;
					void flushPreferencesQueue();
				}, FLUSH_DEBOUNCE_MS);
			}
			return true;
		} catch (error) {
			log.warn('Failed to enqueue preferences update:', error);
			return false;
		}
	}

	async function hasPendingUpdates(): Promise<boolean> {
		try {
			const ownerUserId = await getOwnerIdFrom(database);
			const items = await database.syncQueue.where('action').equals(PREF_ACTION).toArray();
			return items.some((item) => isMutationOwnedBy(item, ownerUserId));
		} catch {
			return false;
		}
	}

	async function applyRemotePreferences(
		remote: Partial<UserPreferencesRecord> | null | undefined,
		options: { skipIfPending?: boolean } = {}
	): Promise<boolean> {
		if (!remote || typeof remote !== 'object') return false;
		if (options.skipIfPending !== false && (await hasPendingUpdates())) {
			return false;
		}

		if (isValidThemePreference(remote.theme)) {
			if (appliers?.applyTheme) {
				await appliers.applyTheme(remote.theme);
			} else if (typeof window !== 'undefined') {
				const { setTheme } = await import('$lib/features/theme');
				setTheme(remote.theme, { sync: false });
			}
		}

		if (typeof remote.sidebarCollapsed === 'boolean') {
			if (appliers?.applySidebarCollapsed) {
				await appliers.applySidebarCollapsed(remote.sidebarCollapsed);
			} else if (typeof document !== 'undefined') {
				document.documentElement.classList.toggle('sidebar-collapsed', remote.sidebarCollapsed);
				const val = remote.sidebarCollapsed ? '1' : '0';
				writeUiCookie(SIDEBAR_COLLAPSED_COOKIE, val);
				try {
					localStorage.setItem(SIDEBAR_STORAGE_KEY, val);
				} catch {
					// Ignore storage errors.
				}
				window.dispatchEvent(
					new CustomEvent('hedgehog:sidebar-synced', {
						detail: { collapsed: remote.sidebarCollapsed }
					})
				);
			}
		}

		if (typeof remote.reduceMotion === 'boolean') {
			if (appliers?.applyReduceMotion) {
				await appliers.applyReduceMotion(remote.reduceMotion);
			} else if (typeof document !== 'undefined') {
				setStoredReduceMotion(remote.reduceMotion);
			}
		}

		if (typeof remote.snowfall === 'boolean' && typeof document !== 'undefined') {
			setStoredSnowfall(remote.snowfall);
		}

		const audioPatch: Partial<UserPreferencesRecord> = {};
		if (isValidSeekStep(remote.seekStep)) audioPatch.seekStep = remote.seekStep;
		if (isValidPlaybackRate(remote.playbackRate)) audioPatch.playbackRate = remote.playbackRate;
		if (typeof remote.autoAdvance === 'boolean') audioPatch.autoAdvance = remote.autoAdvance;
		if (typeof remote.wakeLock === 'boolean') audioPatch.wakeLock = remote.wakeLock;
		if (isValidVolume(remote.volume)) audioPatch.volume = remote.volume;

		if (Object.keys(audioPatch).length > 0) {
			if (appliers?.applyAudioPreferences) {
				await appliers.applyAudioPreferences(audioPatch);
			} else if (typeof window !== 'undefined') {
				const { audioStore } = await import('$lib/features/audio-player');
				audioStore.applySyncedPreferences(audioPatch);
			}
		}

		const notificationPatch: Partial<Record<NotificationPreferenceFieldKey, boolean>> = {};
		for (const key of NOTIFICATION_PREFERENCE_FIELD_KEYS) {
			const value = remote[key];
			if (typeof value === 'boolean') notificationPatch[key] = value;
		}
		if (Object.keys(notificationPatch).length > 0) {
			if (appliers?.applyNotificationPreferences) {
				await appliers.applyNotificationPreferences(notificationPatch);
			} else if (typeof window !== 'undefined') {
				window.dispatchEvent(
					new CustomEvent('hedgehog:notification-preferences-synced', {
						detail: notificationPatch
					})
				);
			}
		}

		if (remote.lastPlayerState) {
			const normalized = normalizeLastPlayerState(remote.lastPlayerState);
			if (normalized) {
				if (appliers?.applyLastPlayerState) {
					await appliers.applyLastPlayerState(normalized);
				} else if (typeof window !== 'undefined') {
					const { audioStore } = await import('$lib/features/audio-player');
					void audioStore.restoreLastPlayerState(normalized);
				}
			}
		}

		return true;
	}

	return {
		enqueuePreferencesUpdate,
		flushPreferencesQueue,
		applyRemotePreferences,
		hasPendingUpdates,
		clearPendingTimer
	};
}

const defaultPreferencesSync = createPreferencesSync();

setPreferencesPatchSink((patch, options) =>
	defaultPreferencesSync.enqueuePreferencesUpdate(patch, options)
);

export const enqueuePreferencesUpdate = defaultPreferencesSync.enqueuePreferencesUpdate;
export const flushPreferencesQueue = defaultPreferencesSync.flushPreferencesQueue;
export const applyRemotePreferences = defaultPreferencesSync.applyRemotePreferences;
export const clearPendingPreferencesTimer = defaultPreferencesSync.clearPendingTimer;

export function collectLocalPreferencesSnapshot(): UserPreferencesPatch | null {
	if (typeof window === 'undefined') return null;
	const patch: UserPreferencesPatch = {};
	try {
		const themeRaw = localStorage.getItem('hedgehog:theme');
		if (isValidThemePreference(themeRaw)) patch.theme = themeRaw;
		const collapsedRaw = localStorage.getItem(SIDEBAR_STORAGE_KEY);
		if (collapsedRaw === '1' || collapsedRaw === '0') {
			patch.sidebarCollapsed = collapsedRaw === '1';
		}
		const reduceRaw = localStorage.getItem(REDUCE_MOTION_STORAGE_KEY);
		if (reduceRaw === 'true' || reduceRaw === 'false') {
			patch.reduceMotion = reduceRaw === 'true';
		}
		const snowfallRaw = localStorage.getItem(SNOWFALL_STORAGE_KEY);
		if (snowfallRaw === 'true' || snowfallRaw === 'false') {
			patch.snowfall = snowfallRaw === 'true';
		}
		const audioUiRaw = localStorage.getItem('audio:ui:store');
		if (audioUiRaw) {
			const parsed = JSON.parse(audioUiRaw) as {
				volume?: unknown;
				currentTime?: unknown;
				currentTrack?: {
					id?: unknown;
					versionId?: unknown;
					duration?: unknown;
					title?: unknown;
					bookId?: unknown;
					volumeId?: unknown;
					broadcastId?: unknown;
				} | null;
			};
			if (isValidVolume(parsed.volume)) patch.volume = parsed.volume;
			if (parsed.currentTrack && !parsed.currentTrack.broadcastId && parsed.currentTrack.id) {
				const lastState = normalizeLastPlayerState({
					chapterId: String(parsed.currentTrack.id),
					versionId:
						typeof parsed.currentTrack.versionId === 'string'
							? parsed.currentTrack.versionId
							: 'default',
					currentTime: Number(parsed.currentTime ?? 0),
					duration: parsed.currentTrack.duration,
					trackTitle: parsed.currentTrack.title,
					bookId: parsed.currentTrack.bookId,
					volumeId: parsed.currentTrack.volumeId,
					updatedAt: Date.now()
				});
				if (lastState) patch.lastPlayerState = lastState;
			}
		}
		const seekRaw = Number(localStorage.getItem(SEEK_STEP_STORAGE_KEY));
		if (isValidSeekStep(seekRaw)) patch.seekStep = seekRaw;
		const rateRaw = Number(localStorage.getItem(PLAYBACK_RATE_STORAGE_KEY));
		if (isValidPlaybackRate(rateRaw)) patch.playbackRate = rateRaw;
		const autoRaw = localStorage.getItem(AUTO_ADVANCE_STORAGE_KEY);
		if (autoRaw === 'true' || autoRaw === 'false') patch.autoAdvance = autoRaw === 'true';
		const wakeRaw = localStorage.getItem(WAKE_LOCK_STORAGE_KEY);
		if (wakeRaw === 'true' || wakeRaw === 'false') patch.wakeLock = wakeRaw === 'true';
	} catch {
		// Ignore localStorage parse failures.
	}
	return normalizePreferencesPatch(patch);
}
