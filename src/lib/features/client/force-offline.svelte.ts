import { browser } from '$app/environment';

const STORAGE_KEY = 'hedgehog:force-offline';
const CACHE_NAME = 'offline-meta';
const CACHE_KEY = '/__force-offline';

function readStored(): boolean {
	if (!browser) return false;
	try {
		return localStorage.getItem(STORAGE_KEY) === '1';
	} catch {
		return false;
	}
}

let enabled = $state(readStored());
let initialized = false;

async function writeCache(value: boolean): Promise<void> {
	if (typeof caches === 'undefined') return;
	try {
		const cache = await caches.open(CACHE_NAME);
		await cache.put(CACHE_KEY, new Response(JSON.stringify(value)));
	} catch {
		// Cache Storage can be unavailable in private mode.
	}
}

function postForceOffline(
	target: ServiceWorker | null | undefined,
	value: boolean
): Promise<void> | null {
	if (!target) return null;
	return new Promise((resolve) => {
		const channel = new MessageChannel();
		let settled = false;
		const finish = () => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			channel.port1.close();
			resolve();
		};
		const timer = setTimeout(finish, 1500);
		channel.port1.onmessage = finish;
		try {
			target.postMessage({ type: 'SET_FORCE_OFFLINE', value }, [channel.port2]);
		} catch {
			finish();
		}
	});
}

async function notifyServiceWorker(value: boolean): Promise<void> {
	const controller = navigator.serviceWorker?.controller;
	if (controller) {
		await postForceOffline(controller, value);
		return;
	}
	try {
		const registration = await navigator.serviceWorker?.ready;
		await postForceOffline(registration?.active, value);
	} catch {
		// No active worker yet; init() will notify it as soon as registration is ready.
	}
}

function notifyForceOfflineChange(value: boolean): void {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(
		new CustomEvent('hedgehog:force-offline-change', { detail: { enabled: value } })
	);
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
		void notifyServiceWorker(enabled);
		window.addEventListener('storage', (event) => {
			if (event.key !== STORAGE_KEY) return;
			const next = event.newValue === '1';
			if (next === enabled) return;
			enabled = next;
			void writeCache(enabled);
			void notifyServiceWorker(enabled);
			notifyForceOfflineChange(enabled);
		});
	},
	async set(value: boolean, signal?: AbortSignal): Promise<void> {
		// Persist the SW/cache marker and wait for the worker to acknowledge it
		// before exposing the new state to the page. A reload during this await
		// still sees the previous state, so it can't enter forced mode early.
		await writeCache(value);
		if (signal?.aborted) return;
		await notifyServiceWorker(value);
		if (signal?.aborted) return;
		const changed = enabled !== value;
		enabled = value;
		try {
			localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
		} catch {
			// Storage can be unavailable.
		}
		if (changed) notifyForceOfflineChange(value);
	}
};
