/**
 * Cross-tab coordination using the Web Locks API with a safe fallback when
 * `navigator.locks` is unavailable (e.g. non-secure contexts or older browsers).
 */
export async function withCrossTabLock<T>(
	name: string,
	fn: () => Promise<T>,
	options: { ifAvailable?: boolean; onBusy?: () => T } = {}
): Promise<T> {
	if (typeof navigator === 'undefined' || !navigator.locks?.request) {
		return fn();
	}
	if (options.ifAvailable) {
		return navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
			if (!lock) {
				if (options.onBusy) return options.onBusy();
				return undefined as T;
			}
			return fn();
		});
	}
	return navigator.locks.request(name, () => fn());
}
