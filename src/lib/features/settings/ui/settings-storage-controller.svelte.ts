import { SvelteURL } from 'svelte/reactivity';
import { useDexie, db } from '$lib/features/offline-db';
import { offlinePages } from '$lib/features/offline-pages/offline-pages.svelte';
import { forceOffline } from '$lib/features/client';
import { subscribePwaStandalone } from '$lib/shared/lib/device';
import { markPageAppReady } from '$lib/shared/lib/page-cache';
import { strings } from '$lib/shared/constants';
import {
	clearAppCache,
	fetchStorageEstimate,
	type StorageEstimateInfo
} from '$lib/features/settings/model/settings-helpers';

export interface SettingsStorageControllerDeps {
	showToast: (message: string) => void;
	setOnline: (online: boolean) => void;
	getWarmScope: () => { signedIn: boolean; isAdmin: boolean; userId: string | null };
	getOfflineWarmAll: () => boolean;
}

/** Storage estimate, cache cleanup, force-offline and offline warm-up controls. */
export function createSettingsStorageController(deps: SettingsStorageControllerDeps) {
	let storageInfo = $state<StorageEstimateInfo>({
		usage: 0,
		quota: 0,
		formattedUsage: strings.layout.bytesZeroMb,
		formattedQuota: strings.layout.bytesZeroMb,
		percentage: 0
	});
	let isClearModalOpen = $state(false);
	let isOfflineResumeModalOpen = $state(false);
	let pendingManualWarm = $state(false);
	let isPwaStandalone = $state(false);
	let isClearing = $state(false);
	let isForceOfflinePending = $state(false);
	let forceOfflineSetupAbort: AbortController | null = null;

	const offlineWarmAllowed = $derived(isPwaStandalone || deps.getOfflineWarmAll());

	// Live Dexie queries
	const downloadsCountQuery = useDexie(
		() => db.downloads.count(),
		() => 0
	);

	function openClearModal() {
		isClearModalOpen = true;
	}

	function closeClearModal() {
		isClearModalOpen = false;
	}

	function closeOfflineResumeModal() {
		isOfflineResumeModalOpen = false;
	}

	async function handleConfirmClearCache() {
		isClearing = true;
		try {
			// Cache cleanup must not silently delete the user's offline library.
			const res = await clearAppCache({ clearDownloads: false });
			if (res.success) {
				offlinePages.reset();
				deps.showToast(strings.settings.toastCacheCleared);
			} else {
				deps.showToast(strings.settings.toastCacheClearError);
			}
			storageInfo = await fetchStorageEstimate();
		} finally {
			isClearing = false;
			isClearModalOpen = false;
		}
	}

	async function handleForceOfflineChange(enabled: boolean) {
		if (isForceOfflinePending) return;

		if (!enabled) {
			await forceOffline.set(false);
			deps.setOnline(navigator.onLine);
			deps.showToast(strings.settings.toastForceOfflineOff);
			return;
		}

		// Keep /settings available offline: its cached HTML must only become
		// app-ready after every chunk it references is in Cache Storage. Otherwise
		// SvelteKit fails to load a chunk in forced mode and reloads in a loop.
		const controller = new AbortController();
		forceOfflineSetupAbort = controller;
		isForceOfflinePending = true;
		const onPageHide = () => controller.abort();
		window.addEventListener('pagehide', onPageHide, { once: true });

		try {
			try {
				const response = await fetch('/settings', {
					headers: { accept: 'text/html' },
					credentials: 'same-origin',
					cache: 'no-store',
					signal: controller.signal
				});
				if (
					response.ok &&
					(response.headers.get('content-type') ?? '').includes('text/html') &&
					typeof caches !== 'undefined'
				) {
					const html = await response.clone().text();
					const cache = await caches.open('pages-auth-cache');
					await cache.put('/settings', response.clone());

					const assetCache = await caches.open('app-assets');
					const assetUrls: string[] = [];
					const addAssetUrl = (value: string) => {
						try {
							const parsed = new SvelteURL(value, location.origin);
							if (
								parsed.origin === location.origin &&
								parsed.pathname.startsWith('/_app/immutable/')
							) {
								if (!assetUrls.includes(parsed.href)) assetUrls.push(parsed.href);
							}
						} catch {
							// Ignore malformed resource URLs.
						}
					};
					for (const entry of performance.getEntriesByType('resource')) addAssetUrl(entry.name);
					const linkHeader = response.headers.get('link') ?? '';
					for (const match of linkHeader.matchAll(/_app\/immutable\/[^"',<>\s;]+/g)) {
						addAssetUrl(match[0]);
					}
					for (const match of html.matchAll(/_app\/immutable\/[^"'<>\s]+/g)) {
						addAssetUrl(match[0]);
					}

					// No old 120-entry cap: the settings route loads >120 immutable
					// resources; stopping early left chunks missing after reload.
					for (const url of assetUrls) {
						if (controller.signal.aborted) break;
						try {
							if (await assetCache.match(url)) continue;
							const asset = await fetch(url, { signal: controller.signal });
							if (asset.ok) await assetCache.put(url, asset);
						} catch {
							// Best effort: an aborted navigation retries on the next toggle.
						}
					}
					if (!controller.signal.aborted) await markPageAppReady('/settings');
				}
			} catch {
				// The currently open page is still usable; the warm-up retries later.
			}

			// A reload/navigation while caching must not persist a half-prepared
			// forced mode: the next page would have missing chunks and reload forever.
			if (controller.signal.aborted) return;
			// WebKit needs a moment for Cache Storage writes to become durable for
			// the next document. Do it before switching the worker to forced mode,
			// so a reload during this window aborts cleanly instead of looping.
			await new Promise((resolve) => setTimeout(resolve, 500));
			if (controller.signal.aborted) return;

			await forceOffline.set(true, controller.signal);
			if (controller.signal.aborted) return;
			offlinePages.pause();
			deps.setOnline(false);
			deps.showToast(strings.settings.toastForceOfflineOn);
		} finally {
			window.removeEventListener('pagehide', onPageHide);
			if (forceOfflineSetupAbort === controller) forceOfflineSetupAbort = null;
			isForceOfflinePending = false;
		}
	}

	function startOfflineWarm() {
		const { signedIn, isAdmin, userId } = deps.getWarmScope();
		offlinePages.forceStart(signedIn, isAdmin, userId);
	}

	function handleResumeOfflineCache() {
		pendingManualWarm = false;
		if (forceOffline.enabled) {
			isOfflineResumeModalOpen = true;
			return;
		}
		offlinePages.resume();
	}

	function handlePauseResumeOfflineWarm() {
		if (offlinePages.state.paused) handleResumeOfflineCache();
		else offlinePages.pause();
	}

	function handleManualOfflineWarm() {
		if (forceOffline.enabled) {
			pendingManualWarm = true;
			isOfflineResumeModalOpen = true;
			return;
		}
		startOfflineWarm();
	}

	async function handleConfirmOfflineResume() {
		await forceOffline.set(false);
		isOfflineResumeModalOpen = false;
		deps.setOnline(navigator.onLine);
		if (pendingManualWarm) {
			pendingManualWarm = false;
			startOfflineWarm();
		} else {
			offlinePages.resume();
		}
		deps.showToast(strings.settings.toastOfflineResumed);
	}

	function init(): () => void {
		forceOffline.init();
		const unsubscribe = subscribePwaStandalone((standalone) => {
			isPwaStandalone = standalone;
		});
		// Initial storage estimate
		void fetchStorageEstimate().then((info) => {
			storageInfo = info;
		});
		return unsubscribe;
	}

	function destroy() {
		forceOfflineSetupAbort?.abort();
	}

	return {
		get storageInfo() {
			return storageInfo;
		},
		get isClearModalOpen() {
			return isClearModalOpen;
		},
		set isClearModalOpen(open: boolean) {
			isClearModalOpen = open;
		},
		get isOfflineResumeModalOpen() {
			return isOfflineResumeModalOpen;
		},
		set isOfflineResumeModalOpen(open: boolean) {
			isOfflineResumeModalOpen = open;
		},
		get isPwaStandalone() {
			return isPwaStandalone;
		},
		get offlineWarmAllowed() {
			return offlineWarmAllowed;
		},
		get isClearing() {
			return isClearing;
		},
		get isForceOfflinePending() {
			return isForceOfflinePending;
		},
		get forceOfflineEnabled() {
			return forceOffline.enabled;
		},
		get warm() {
			return offlinePages.state;
		},
		get warmLabel() {
			return offlinePages.label;
		},
		get downloadsCount() {
			return downloadsCountQuery.data;
		},
		openClearModal,
		closeClearModal,
		closeOfflineResumeModal,
		handleConfirmClearCache,
		handleForceOfflineChange,
		handleResumeOfflineCache,
		handlePauseResumeOfflineWarm,
		handleManualOfflineWarm,
		handleConfirmOfflineResume,
		init,
		destroy
	};
}

export type SettingsStorageController = ReturnType<typeof createSettingsStorageController>;
