import { strings } from '$lib/shared/constants';
import { forceOffline } from '$lib/features/client';
import { syncStatus } from '$lib/features/services';

export interface SettingsSyncControllerDeps {
	showToast: (message: string) => void;
	getSignedIn: () => boolean;
}

/** Online status, manual sync and the sync queue of the settings page. */
export function createSettingsSyncController(deps: SettingsSyncControllerDeps) {
	let isOnline = $state(true);
	let isSyncing = $state(false);
	let isClearQueueModalOpen = $state(false);
	const isSignedIn = $derived(Boolean(deps.getSignedIn()));

	async function handleManualSync() {
		if (!isOnline || isSyncing || !isSignedIn) return;
		isSyncing = true;
		try {
			const res = await syncStatus.syncNow();
			if (res.ok) {
				if (res.pushed > 0 && res.pulled) {
					deps.showToast(`Синхронизировано: отправлено ${res.pushed}, получены обновления`);
				} else if (res.pushed > 0) {
					deps.showToast(strings.settings.toastSyncedActions(res.pushed));
				} else if (res.pulled) {
					deps.showToast('Данные обновлены с сервера');
				} else {
					deps.showToast(strings.settings.toastAlreadySynced);
				}
			} else {
				deps.showToast(res.error || strings.settings.toastSyncError);
			}
		} finally {
			isSyncing = false;
		}
	}

	async function handleConfirmClearQueue() {
		await syncStatus.clearOwnedQueue();
		isClearQueueModalOpen = false;
		deps.showToast('Очередь синхронизации очищена');
	}

	function handleOnline() {
		isOnline = !forceOffline.enabled;
		if (!forceOffline.enabled) deps.showToast(strings.settings.toastOnline);
	}

	function handleOffline() {
		isOnline = false;
		deps.showToast(strings.settings.toastOffline);
	}

	function setOnline(online: boolean) {
		isOnline = online;
	}

	function openClearQueueModal() {
		isClearQueueModalOpen = true;
	}

	function closeClearQueueModal() {
		isClearQueueModalOpen = false;
	}

	function removeQueueItem(id: number) {
		void syncStatus.removeQueueItem(id);
	}

	function init() {
		syncStatus.init();
		if (typeof navigator !== 'undefined') {
			isOnline = navigator.onLine && !forceOffline.enabled;
		}
		window.addEventListener('online', handleOnline);
		window.addEventListener('offline', handleOffline);
	}

	function destroy() {
		window.removeEventListener('online', handleOnline);
		window.removeEventListener('offline', handleOffline);
	}

	return {
		get isOnline() {
			return isOnline;
		},
		get isSyncing() {
			return isSyncing;
		},
		get isSignedIn() {
			return isSignedIn;
		},
		get isClearQueueModalOpen() {
			return isClearQueueModalOpen;
		},
		set isClearQueueModalOpen(open: boolean) {
			isClearQueueModalOpen = open;
		},
		get pendingCount() {
			return syncStatus.pendingCount;
		},
		get pendingItems() {
			return syncStatus.pendingItems;
		},
		get lastError() {
			return syncStatus.lastError;
		},
		get lastSyncedAt() {
			return syncStatus.lastSyncedAt;
		},
		handleManualSync,
		handleConfirmClearQueue,
		removeQueueItem,
		openClearQueueModal,
		closeClearQueueModal,
		setOnline,
		init,
		destroy
	};
}

export type SettingsSyncController = ReturnType<typeof createSettingsSyncController>;
