import { createAuthClient } from 'better-auth/client';
import { telegramClient } from 'better-auth-telegram/client';

function isClientOffline(): boolean {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
	try {
		return (
			typeof localStorage !== 'undefined' && localStorage.getItem('hedgehog:force-offline') === '1'
		);
	} catch {
		return false;
	}
}

const offlineAwareFetch: typeof fetch = (input, init) => {
	if (isClientOffline()) {
		return Promise.resolve(
			new Response(JSON.stringify({ error: 'offline' }), {
				status: 503,
				statusText: 'Service Unavailable',
				headers: { 'Content-Type': 'application/json' }
			})
		);
	}
	return fetch(input, init);
};

export const authClient = createAuthClient({
	fetchOptions: {
		credentials: 'include', // required for link/unlink
		customFetchImpl: offlineAwareFetch
	},
	plugins: [telegramClient()]
});
