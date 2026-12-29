import { isPwaStandalone } from '$lib/shared/lib/device';

export type PushPermissionState = NotificationPermission | 'unsupported';

/** WebKit with no foreign engine token: Safari, iOS Safari and WebKit-based browsers. */
export function isWebKitBrowser(userAgent: string): boolean {
	if (!/AppleWebKit/i.test(userAgent)) return false;
	return !/(?:Chrome|Chromium|CriOS|Android|Edg|OPR|Firefox|FxiOS)/i.test(userAgent);
}

/**
 * Safari/WebKit exposes Web Push only for installed web apps. Calling
 * `PushManager.getSubscription()` from a regular tab while the service worker
 * controls the page hangs the WebKit renderer and freezes /settings (RESP-04).
 * Keep the capability check independent from globals so it is unit-testable.
 */
export function supportsPushInContext(input: {
	hasWindow: boolean;
	hasNotification: boolean;
	hasServiceWorker: boolean;
	hasPushManager: boolean;
	userAgent: string;
	standalone: boolean;
}): boolean {
	if (
		!input.hasWindow ||
		!input.hasNotification ||
		!input.hasServiceWorker ||
		!input.hasPushManager
	) {
		return false;
	}
	if (isWebKitBrowser(input.userAgent) && !input.standalone) return false;
	return true;
}

export function isPushSupported(): boolean {
	return supportsPushInContext({
		hasWindow: typeof window !== 'undefined',
		hasNotification: typeof window !== 'undefined' && 'Notification' in window,
		hasServiceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
		hasPushManager: typeof window !== 'undefined' && 'PushManager' in window,
		userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
		standalone: isPwaStandalone()
	});
}

export function getPushPermission(): PushPermissionState {
	if (!isPushSupported()) return 'unsupported';
	return Notification.permission;
}

function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
	const padded = value.padEnd(Math.ceil(value.length / 4) * 4, '=');
	const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');
	const binary = atob(base64);
	const bytes = new Uint8Array(new ArrayBuffer(binary.length));
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

async function getReadyServiceWorker(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
	if (!isPushSupported()) return null;
	try {
		return await Promise.race([
			navigator.serviceWorker.ready,
			new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
		]);
	} catch {
		return null;
	}
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
	const registration = await getReadyServiceWorker();
	if (!registration) return null;
	try {
		return await registration.pushManager.getSubscription();
	} catch {
		return null;
	}
}

async function sha256Hex(value: string): Promise<string> {
	const data = new TextEncoder().encode(value);
	try {
		if (typeof crypto !== 'undefined' && crypto.subtle) {
			const digest = await crypto.subtle.digest('SHA-256', data);
			return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
				''
			);
		}
	} catch {
		// Fallback below for rare contexts without SubtleCrypto.
	}
	let hash = 2166136261;
	for (const byte of data) hash = Math.imul(hash ^ byte, 16777619);
	return 'v1-' + (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Stable per-browser fingerprint used to group push subscriptions into one
 * «device» after Safari/Chrome drops its local subscription on cache reset.
 * It intentionally contains no random storage value: a fresh push endpoint
 * from the same browser must replace the old row rather than count as a new
 * device.
 */
export async function getPushDeviceKey(): Promise<string> {
	const nav = navigator as Navigator & {
		hardwareConcurrency?: number;
		deviceMemory?: number;
		userAgentData?: { platform?: string };
	};
	const viewport = typeof window !== 'undefined' ? window : undefined;
	const display = typeof screen !== 'undefined' ? screen : undefined;
	const parts = [
		navigator.userAgent,
		navigator.platform,
		navigator.language,
		Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
		display ? `${display.width}x${display.height}x${display.colorDepth}` : '',
		String(viewport?.devicePixelRatio ?? 1),
		String(nav.hardwareConcurrency ?? ''),
		String(nav.deviceMemory ?? ''),
		nav.userAgentData?.platform ?? ''
	];
	return sha256Hex(parts.join('|'));
}

export interface PushServerSubscriptionState {
	quiet: boolean;
}

async function sendSubscriptionToServer(
	subscription: PushSubscription,
	quiet?: boolean
): Promise<PushServerSubscriptionState> {
	const deviceKey = await getPushDeviceKey();
	const response = await fetch('/api/push/subscribe', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			subscription: subscription.toJSON(),
			deviceKey,
			...(quiet === undefined ? {} : { quiet })
		})
	});
	if (!response.ok) throw new Error('push-subscribe-failed');
	const data = (await response.json().catch(() => null)) as { quiet?: unknown } | null;
	return { quiet: data?.quiet === true };
}

export async function subscribePushOnThisDevice(
	publicKey: string,
	quiet?: boolean
): Promise<{ subscription: PushSubscription; quiet: boolean }> {
	if (!isPushSupported() || !publicKey) throw new Error('push-unavailable');
	if (Notification.permission === 'denied') throw new Error('push-denied');
	if (Notification.permission === 'default') {
		const permission = await Notification.requestPermission();
		if (permission !== 'granted') {
			throw new Error(permission === 'denied' ? 'push-denied' : 'push-dismissed');
		}
	}
	const registration = await getReadyServiceWorker();
	if (!registration) throw new Error('push-unavailable');
	let subscription = await registration.pushManager.getSubscription();
	if (!subscription) {
		subscription = await registration.pushManager.subscribe({
			userVisibleOnly: true,
			applicationServerKey: urlBase64ToUint8Array(publicKey)
		});
	}
	const saved = await sendSubscriptionToServer(subscription, quiet);
	return { subscription, quiet: saved.quiet };
}

export async function syncPushSubscriptionWithServer(
	quiet?: boolean
): Promise<PushServerSubscriptionState | null> {
	const subscription = await getCurrentPushSubscription();
	if (!subscription) return null;
	try {
		return await sendSubscriptionToServer(subscription, quiet);
	} catch {
		return null;
	}
}

export async function removePushSubscriptionFromServer(endpoint: string): Promise<void> {
	if (!endpoint) return;
	const response = await fetch('/api/push/unsubscribe', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ endpoint })
	});
	if (!response.ok) throw new Error('push-unsubscribe-failed');
}

export async function unsubscribePushOnThisDevice(): Promise<void> {
	const subscription = await getCurrentPushSubscription();
	if (!subscription) return;
	await removePushSubscriptionFromServer(subscription.endpoint);
	await subscription.unsubscribe();
}
