const STORAGE_PREFIX = 'hedgehog:passkey-device:';

export interface PasskeyDeviceStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

function defaultStorage(): PasskeyDeviceStorage | null {
	if (typeof window === 'undefined') return null;
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

function storageKey(userId: string): string {
	return STORAGE_PREFIX + userId;
}

/** Credential id of a passkey known to exist on this browser/device for the account. */
export function readPasskeyDeviceCredential(
	userId: string | null | undefined,
	storage: PasskeyDeviceStorage | null = defaultStorage()
): string | null {
	if (!userId || !storage) return null;
	try {
		return storage.getItem(storageKey(userId))?.trim() || null;
	} catch {
		return null;
	}
}

export function rememberPasskeyDeviceCredential(
	userId: string | null | undefined,
	credentialId: string | null | undefined,
	storage: PasskeyDeviceStorage | null = defaultStorage()
): void {
	if (!userId || !credentialId || !storage) return;
	try {
		storage.setItem(storageKey(userId), credentialId);
	} catch {
		// Browser storage can be unavailable (private mode or full quota) — the feature is optional.
	}
}

export function forgetPasskeyDeviceCredential(
	userId: string | null | undefined,
	storage: PasskeyDeviceStorage | null = defaultStorage()
): void {
	if (!userId || !storage) return;
	try {
		storage.removeItem(storageKey(userId));
	} catch {
		// Ignore unavailable storage.
	}
}

/**
 * Confirms that the locally remembered passkey is still attached to the account.
 * If the passkey was deleted on another device (or here), the stale marker is removed.
 */
export function confirmPasskeyOnDevice(
	userId: string | null | undefined,
	passkeys: readonly { credentialID?: string | null }[],
	storage: PasskeyDeviceStorage | null = defaultStorage()
): boolean {
	const credentialId = readPasskeyDeviceCredential(userId, storage);
	if (!credentialId) return false;
	if (passkeys.some((passkey) => passkey.credentialID === credentialId)) return true;
	forgetPasskeyDeviceCredential(userId, storage);
	return false;
}
