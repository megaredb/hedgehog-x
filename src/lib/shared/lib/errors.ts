const NETWORK_ERROR_MESSAGE = /failed to fetch|networkerror|network request failed|load failed/i;

/**
 * Trims an Error message and returns it unless it is a generic browser network failure;
 * in that case the contextual fallback is returned instead.
 */
export function nonNetworkErrorMessage(err: unknown, fallback: string): string {
	if (err instanceof Error) {
		const message = err.message.trim();
		if (message && !NETWORK_ERROR_MESSAGE.test(message)) {
			return message;
		}
	}
	return fallback;
}
