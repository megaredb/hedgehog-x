export type PushPermissionState = NotificationPermission | 'unsupported';

export function isPushSupported(): boolean {
	return (
		typeof window !== 'undefined' &&
		'Notification' in window &&
		'serviceWorker' in navigator &&
		'PushManager' in window
	);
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

async function sendSubscriptionToServer(subscription: PushSubscription): Promise<void> {
	const response = await fetch('/api/push/subscribe', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ subscription: subscription.toJSON() })
	});
	if (!response.ok) throw new Error('push-subscribe-failed');
}

export async function subscribePushOnThisDevice(publicKey: string): Promise<PushSubscription> {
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
	await sendSubscriptionToServer(subscription);
	return subscription;
}

export async function syncPushSubscriptionWithServer(): Promise<boolean> {
	const subscription = await getCurrentPushSubscription();
	if (!subscription) return false;
	try {
		await sendSubscriptionToServer(subscription);
		return true;
	} catch {
		return false;
	}
}

export async function removePushSubscriptionFromServer(endpoint: string): Promise<void> {
	if (!endpoint) return;
	await fetch('/api/push/unsubscribe', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ endpoint })
	});
}
