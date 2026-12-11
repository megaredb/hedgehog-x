import { browser } from '$app/environment';

const STORAGE_KEY = 'hedgehog:force-offline';
const CACHE_NAME = 'offline-meta';
const CACHE_KEY = '/__force-offline';

let enabled = $state(false);
let initialized = false;

function readStored(): boolean {
	if (!browser) return false;
	try {
		return localStorage.getItem(STORAGE_KEY) === '1';
	} catch {
		return false;
	}
}

async function writeCache(value: boolean): Promise<void> {
	if (typeof caches === 'undefined') return;
	try {
		const cache = await caches.open(CACHE_NAME);
		await cache.put(CACHE_KEY, new Response(JSON.stringify(value)));
	} catch {
		// Cache Storage can be unavailable in private mode.
	}
}

function notifyServiceWorker(value: boolean): void {
	navigator.serviceWorker?.controller?.postMessage({ type: 'SET_FORCE_OFFLINE', value });
	void navigator.serviceWorker?.ready
		.then((registration) => registration.active?.postMessage({ type: 'SET_FORCE_OFFLINE', value }))
		.catch(() => {});
}

export const forceOffline = {
	get enabled(): boolean {
		return enabled;
	},
	init(): void {
		if (!browser || initialized) return;
		initialized = true;
		enabled = readStored();
		void writeCache(enabled);
		notifyServiceWorker(enabled);
		window.addEventListener('storage', (event) => {
			if (event.key !== STORAGE_KEY) return;
			enabled = event.newValue === '1';
			void writeCache(enabled);
			notifyServiceWorker(enabled);
		});
	},
	async set(value: boolean): Promise<void> {
		enabled = value;
		try {
			localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
		} catch {
			// Storage can be unavailable.
		}
		await writeCache(value);
		notifyServiceWorker(value);
	}
};
