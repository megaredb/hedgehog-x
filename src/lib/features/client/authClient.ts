import { createAuthClient } from 'better-auth/client';
import { passkeyClient } from '@better-auth/passkey/client';
import { telegramClient } from 'better-auth-telegram/client';
import { isClientOffline } from '$lib/shared/lib/device';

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
	plugins: [telegramClient(), passkeyClient()]
});
