import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
	formatBytes,
	formatStorageEstimate,
	isValidSeekStep,
	isValidPlaybackRate,
	getStoredSeekStep,
	setStoredSeekStep,
	getStoredPlaybackRate,
	setStoredPlaybackRate,
	getStoredAutoAdvance,
	setStoredAutoAdvance,
	clearAppCache,
	SEEK_STEPS,
	PLAYBACK_RATES,
	SEEK_STEP_STORAGE_KEY,
	AUTO_ADVANCE_STORAGE_KEY,
	PLAYBACK_RATE_STORAGE_KEY
} from './settings-helpers';
import { getStoredReduceMotion, setStoredReduceMotion } from '$lib/shared/settings/motion';
import { parseReduceMotion } from '$lib/shared/settings/values';
import { REDUCE_MOTION_STORAGE_KEY } from '$lib/shared/constants/settings';
import {
	getMirrorPreference,
	setMirrorPreference,
	getActiveMirrorHost,
	getMirrorOptions,
	MIRROR_STORAGE_KEY,
	PRIMARY_CDN_HOST,
	RU_CDN_HOST
} from '$lib/shared/lib/utils/mirror';

describe('Settings Center Utilities & Formatters', () => {
	const originalWindow = globalThis.window;
	const originalLocalStorage = globalThis.localStorage;
	const originalCaches = globalThis.caches;

	// In-memory mock for localStorage in Node environment
	class MockLocalStorage {
		private store: Record<string, string> = {};

		getItem(key: string): string | null {
			return this.store[key] ?? null;
		}

		setItem(key: string, value: string): void {
			this.store[key] = String(value);
		}

		removeItem(key: string): void {
			delete this.store[key];
		}

		clear(): void {
			this.store = {};
		}
	}

	beforeEach(() => {
		const mockStorage = new MockLocalStorage();
		// @ts-expect-error test mock
		globalThis.localStorage = mockStorage;
	});

	afterEach(() => {
		globalThis.window = originalWindow;
		globalThis.localStorage = originalLocalStorage;
		globalThis.caches = originalCaches;
	});

	describe('formatBytes', () => {
		it('returns "0 МБ" for zero, negative, null, or undefined values', () => {
			assert.equal(formatBytes(0), '0 МБ');
			assert.equal(formatBytes(-100), '0 МБ');
			assert.equal(formatBytes(null), '0 МБ');
			assert.equal(formatBytes(undefined), '0 МБ');
			assert.equal(formatBytes(NaN), '0 МБ');
		});

		it('formats bytes under 1 KB without decimals', () => {
			assert.equal(formatBytes(512), '512 Б');
			assert.equal(formatBytes(100), '100 Б');
		});

		it('formats kilobytes without decimals', () => {
			assert.equal(formatBytes(1024), '1 КБ');
			assert.equal(formatBytes(2048), '2 КБ');
			assert.equal(formatBytes(10240), '10 КБ');
		});

		it('formats megabytes with two decimal places', () => {
			assert.equal(formatBytes(1048576), '1.00 МБ');
			assert.equal(formatBytes(1572864), '1.50 МБ');
			assert.equal(formatBytes(50 * 1024 * 1024), '50.00 МБ');
		});

		it('formats gigabytes with two decimal places', () => {
			assert.equal(formatBytes(1073741824), '1.00 ГБ');
			assert.equal(formatBytes(2.5 * 1024 * 1024 * 1024), '2.50 ГБ');
		});
	});

	describe('formatStorageEstimate', () => {
		it('handles undefined or 0 quota safely without division by zero', () => {
			const res = formatStorageEstimate(0, 0);
			assert.equal(res.usedFormatted, '0 МБ');
			assert.equal(res.quotaFormatted, '0 МБ');
			assert.equal(res.percentage, 0);
		});

		it('calculates used percentage accurately and rounds to 1 decimal place', () => {
			const usage = 250 * 1024 * 1024; // 250 MB
			const quota = 1000 * 1024 * 1024; // 1000 MB
			const res = formatStorageEstimate(usage, quota);

			assert.equal(res.usedFormatted, '250.00 МБ');
			assert.equal(res.quotaFormatted, '1000.00 МБ');
			assert.equal(res.percentage, 25);
		});

		it('clamps percentage between 0 and 100', () => {
			const res = formatStorageEstimate(2000, 1000);
			assert.equal(res.percentage, 100);

			const negativeRes = formatStorageEstimate(-50, 1000);
			assert.equal(negativeRes.percentage, 0);
		});
	});

	describe('Seek step validation and persistence', () => {
		it('validates only permitted seek steps (5, 10, 15, 30)', () => {
			assert.deepEqual(SEEK_STEPS, [5, 10, 15, 30]);
			assert.equal(isValidSeekStep(5), true);
			assert.equal(isValidSeekStep(10), true);
			assert.equal(isValidSeekStep(15), true);
			assert.equal(isValidSeekStep(30), true);

			assert.equal(isValidSeekStep(0), false);
			assert.equal(isValidSeekStep(7), false);
			assert.equal(isValidSeekStep(45), false);
			assert.equal(isValidSeekStep('10'), false);
			assert.equal(isValidSeekStep(null), false);
		});

		it('defaults to 10s when nothing is in storage', () => {
			assert.equal(getStoredSeekStep(), 10);
		});

		it('saves and reads valid seek step to localStorage', () => {
			setStoredSeekStep(15);
			assert.equal(globalThis.localStorage.getItem(SEEK_STEP_STORAGE_KEY), '15');
			assert.equal(getStoredSeekStep(), 15);

			setStoredSeekStep(30);
			assert.equal(getStoredSeekStep(), 30);
		});

		it('falls back to default 10s when stored value is invalid or corrupted', () => {
			globalThis.localStorage.setItem(SEEK_STEP_STORAGE_KEY, 'corrupted_value');
			assert.equal(getStoredSeekStep(), 10);

			globalThis.localStorage.setItem(SEEK_STEP_STORAGE_KEY, '99');
			assert.equal(getStoredSeekStep(), 10);
		});
	});

	describe('Playback rate validation and persistence', () => {
		it('validates standard playback rates (0.25..2)', () => {
			assert.deepEqual(PLAYBACK_RATES, [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);
			assert.equal(isValidPlaybackRate(0.25), true);
			assert.equal(isValidPlaybackRate(0.5), true);
			assert.equal(isValidPlaybackRate(0.75), true);
			assert.equal(isValidPlaybackRate(1), true);
			assert.equal(isValidPlaybackRate(1.25), true);
			assert.equal(isValidPlaybackRate(1.5), true);
			assert.equal(isValidPlaybackRate(1.75), true);
			assert.equal(isValidPlaybackRate(2), true);

			assert.equal(isValidPlaybackRate(0.1), false);
			assert.equal(isValidPlaybackRate(3.0), false);
			assert.equal(isValidPlaybackRate('1.5'), false);
		});

		it('defaults to 1x when nothing is stored', () => {
			assert.equal(getStoredPlaybackRate(), 1);
		});

		it('persists and retrieves chosen playback rate', () => {
			setStoredPlaybackRate(1.5);
			assert.equal(globalThis.localStorage.getItem(PLAYBACK_RATE_STORAGE_KEY), '1.5');
			assert.equal(getStoredPlaybackRate(), 1.5);
		});

		it('falls back to 1x when stored value is invalid', () => {
			globalThis.localStorage.setItem(PLAYBACK_RATE_STORAGE_KEY, 'invalid');
			assert.equal(getStoredPlaybackRate(), 1);
		});
	});

	describe('Auto-advance toggle persistence', () => {
		it('defaults to true when nothing is in storage', () => {
			assert.equal(getStoredAutoAdvance(), true);
		});

		it('stores and reads boolean state', () => {
			setStoredAutoAdvance(false);
			assert.equal(globalThis.localStorage.getItem(AUTO_ADVANCE_STORAGE_KEY), 'false');
			assert.equal(getStoredAutoAdvance(), false);

			setStoredAutoAdvance(true);
			assert.equal(globalThis.localStorage.getItem(AUTO_ADVANCE_STORAGE_KEY), 'true');
			assert.equal(getStoredAutoAdvance(), true);
		});
	});

	describe('CDN Mirror preference & active host', () => {
		it('provides default mirror options: auto, primary, ru', () => {
			const options = getMirrorOptions();
			assert.equal(options.length, 3);
			assert.deepEqual(
				options.map((option) => option.value),
				['auto', 'primary', 'ru']
			);
		});

		it('saves and reads mirror preference', () => {
			assert.equal(getMirrorPreference(), 'auto');

			setMirrorPreference('ru');
			assert.equal(globalThis.localStorage.getItem(MIRROR_STORAGE_KEY), 'ru');
			assert.equal(getMirrorPreference(), 'ru');

			setMirrorPreference('primary');
			assert.equal(getMirrorPreference(), 'primary');
		});

		it('returns correct active mirror host for each preference', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };

			assert.equal(getActiveMirrorHost('primary'), PRIMARY_CDN_HOST);
			assert.equal(getActiveMirrorHost('ru'), RU_CDN_HOST);
			assert.equal(getActiveMirrorHost('auto'), PRIMARY_CDN_HOST);

			// Under Russian domain
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'ru.hedgehog-inc.one' } };
			assert.equal(getActiveMirrorHost('auto'), RU_CDN_HOST);
		});
	});

	describe('Settings storage keys and persistence guarantees', () => {
		it('preserves settings storage keys correctly', () => {
			assert.equal(SEEK_STEP_STORAGE_KEY, 'hedgehog:seek_step');
			assert.equal(AUTO_ADVANCE_STORAGE_KEY, 'hedgehog:auto_advance');
			assert.equal(PLAYBACK_RATE_STORAGE_KEY, 'hedgehog:playback_rate');
			assert.equal(MIRROR_STORAGE_KEY, 'hedgehog:mirror_preference');
		});

		it('parses the reduce-motion flag and defaults it off', () => {
			assert.equal(parseReduceMotion('true'), true);
			assert.equal(parseReduceMotion('false'), false);
			assert.equal(parseReduceMotion(null), null);
			assert.equal(getStoredReduceMotion(), false);
		});

		it('persists the reduce-motion preference', () => {
			setStoredReduceMotion(true);
			assert.equal(globalThis.localStorage.getItem(REDUCE_MOTION_STORAGE_KEY), 'true');
			assert.equal(getStoredReduceMotion(), true);

			setStoredReduceMotion(false);
			assert.equal(getStoredReduceMotion(), false);
		});

		it('round-trips settings state without interference across keys', () => {
			setStoredSeekStep(15);
			setStoredPlaybackRate(1.75);
			setStoredAutoAdvance(false);
			setMirrorPreference('ru');

			assert.equal(getStoredSeekStep(), 15);
			assert.equal(getStoredPlaybackRate(), 1.75);
			assert.equal(getStoredAutoAdvance(), false);
			assert.equal(getMirrorPreference(), 'ru');

			// Check that mutating one does not affect others
			setStoredSeekStep(30);
			assert.equal(getStoredSeekStep(), 30);
			assert.equal(getStoredPlaybackRate(), 1.75);
			assert.equal(getStoredAutoAdvance(), false);
			assert.equal(getMirrorPreference(), 'ru');
		});
	});

	describe('clearAppCache', () => {
		function createMockCacheStorage(initial: Record<string, Record<string, Response>>) {
			const buckets = new Map<string, Map<string, Response>>();
			for (const [cacheName, entries] of Object.entries(initial)) {
				buckets.set(cacheName, new Map(Object.entries(entries)));
			}

			const cacheStorage = {
				async open(cacheName: string) {
					let bucket = buckets.get(cacheName);
					if (!bucket) {
						bucket = new Map();
						buckets.set(cacheName, bucket);
					}
					return {
						async match(request: RequestInfo | URL) {
							const key = typeof request === 'string' ? request : String(request);
							return bucket.get(key)?.clone();
						},
						async put(request: RequestInfo | URL, response: Response) {
							const key = typeof request === 'string' ? request : String(request);
							bucket.set(key, response);
						},
						async delete(request: RequestInfo | URL) {
							const key = typeof request === 'string' ? request : String(request);
							return bucket.delete(key);
						}
					};
				},
				async keys() {
					return [...buckets.keys()];
				},
				async delete(cacheName: string) {
					return buckets.delete(cacheName);
				}
			};

			return { buckets, cacheStorage: cacheStorage as unknown as CacheStorage };
		}

		it('clears all caches and removes offline-last-warm without recreating offline-meta when force-offline is off', async () => {
			const { buckets, cacheStorage } = createMockCacheStorage({
				'pages-cache': { '/': new Response('home') },
				'offline-meta': { '/__force-offline': new Response(JSON.stringify(false)) }
			});
			globalThis.caches = cacheStorage;
			globalThis.localStorage.setItem('hedgehog:offline-last-warm', JSON.stringify({ guest: 123 }));

			const res = await clearAppCache({ clearDownloads: false });
			assert.equal(res.success, true);
			assert.deepEqual(res.clearedCaches.sort(), ['offline-meta', 'pages-cache']);
			assert.equal(buckets.has('pages-cache'), false);
			assert.equal(buckets.has('offline-meta'), false);
			assert.equal(globalThis.localStorage.getItem('hedgehog:offline-last-warm'), null);
		});

		it('preserves /__force-offline marker in offline-meta when force-offline is enabled in localStorage', async () => {
			const { buckets, cacheStorage } = createMockCacheStorage({
				'pages-cache': { '/': new Response('home') },
				'offline-meta': { '/__offline-app-ready': new Response('["/"]') }
			});
			globalThis.caches = cacheStorage;
			globalThis.localStorage.setItem('hedgehog:force-offline', '1');
			globalThis.localStorage.setItem('hedgehog:offline-last-warm', JSON.stringify({ auth: 456 }));

			const res = await clearAppCache({ clearDownloads: false });
			assert.equal(res.success, true);
			assert.equal(buckets.has('pages-cache'), false);
			const metaBucket = buckets.get('offline-meta');
			assert.ok(metaBucket, 'offline-meta cache should be recreated for /__force-offline');
			const marker = metaBucket.get('/__force-offline');
			assert.ok(marker, '/__force-offline marker should be preserved');
			assert.equal(await marker.json(), true);
			assert.equal(metaBucket.has('/__offline-app-ready'), false);
			assert.equal(globalThis.localStorage.getItem('hedgehog:offline-last-warm'), null);
		});

		it('preserves /__force-offline when marker is true in offline-meta even without localStorage flag', async () => {
			const { buckets, cacheStorage } = createMockCacheStorage({
				'pages-auth-cache': { '/settings': new Response('settings') },
				'offline-meta': { '/__force-offline': new Response(JSON.stringify(true)) }
			});
			globalThis.caches = cacheStorage;

			const res = await clearAppCache({ clearDownloads: false });
			assert.equal(res.success, true);
			assert.equal(buckets.get('offline-meta')?.has('/__force-offline'), true);
			assert.equal(await buckets.get('offline-meta')?.get('/__force-offline')?.json(), true);
		});
	});
});
