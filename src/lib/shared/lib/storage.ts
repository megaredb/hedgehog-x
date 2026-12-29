/**
 * SSR- and private-mode-safe localStorage helpers.
 * Never throw on SecurityError, QuotaExceededError, or corrupted JSON.
 */

function getLocalStorage(): Storage | null {
	try {
		if (typeof localStorage === 'undefined') return null;
		return localStorage;
	} catch {
		return null;
	}
}

export function readStorage(key: string): string | null {
	const storage = getLocalStorage();
	if (!storage) return null;
	try {
		return storage.getItem(key);
	} catch {
		return null;
	}
}

export function writeStorage(key: string, value: string): boolean {
	const storage = getLocalStorage();
	if (!storage) return false;
	try {
		storage.setItem(key, value);
		return true;
	} catch {
		return false;
	}
}

export function removeStorage(key: string): boolean {
	const storage = getLocalStorage();
	if (!storage) return false;
	try {
		storage.removeItem(key);
		return true;
	} catch {
		return false;
	}
}

export function readJsonStorage<T>(key: string, fallback: T): T {
	const raw = readStorage(key);
	if (raw === null) return fallback;
	try {
		return JSON.parse(raw) as T;
	} catch {
		return fallback;
	}
}

export function writeJsonStorage(key: string, value: unknown): boolean {
	try {
		return writeStorage(key, JSON.stringify(value));
	} catch {
		return false;
	}
}
