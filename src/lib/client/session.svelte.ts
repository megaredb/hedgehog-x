import { authClient } from './authClient';
import { createLogger } from '../logger';
import {
	loadCachedSession,
	saveCachedSession,
	clearCachedSession,
	clearCachedAccounts,
	type SessionData
} from './auth-storage';
import { clearSessionLocalState } from './db/syncState';
import { guestAdoption } from './services/guestAdoption.svelte';

const log = createLogger('Auth');

// Tracks the last authenticated identity seen on this device. Session expiry or
// revocation is a logout for local-data purposes too, not just an explicit click.
let knownSessionUserId: string | null = loadCachedSession()?.user?.id ?? null;

async function clearAuthPageCache(): Promise<void> {
	if (typeof caches !== 'undefined') {
		await caches.delete('pages-auth-cache').catch(() => {});
		// Public SSR pages also embed personal flags (Premium badge, admin link).
		await caches.delete('pages-cache').catch(() => {});
	}
}

async function clearAudioLocalState(): Promise<void> {
	const { audioStore } = await import('$lib/audio-store.svelte');
	audioStore.clearAllLocalState();
}

async function reconcileSessionIdentity(userId: string | null): Promise<void> {
	if (userId) {
		if (knownSessionUserId && knownSessionUserId !== userId) {
			await clearSessionLocalState();
			await clearAuthPageCache();
			await clearAudioLocalState();
		}
		knownSessionUserId = userId;
		return;
	}

	if (knownSessionUserId) {
		knownSessionUserId = null;
		await clearSessionLocalState();
		await clearAuthPageCache();
		await clearAudioLocalState();
	}
}

export type { SessionData };

export interface SsrSessionUser {
	id: string;
	name: string;
	email: string;
	image?: string | null;
	role?: string | null;
	customName?: string | null;
	customAvatar?: string | null;
	telegramAvatar?: string | null;
	telegramOidcUsername?: string | null;
	discordAvatar?: string | null;
	discordUsername?: string | null;
}

function applyCustomProfile(data: SessionData | null): SessionData | null {
	if (!data?.user) return data;
	const raw = data.user as typeof data.user & {
		customName?: string | null;
		customAvatar?: string | null;
	};
	const customName = raw.customName?.trim();
	const customAvatar = raw.customAvatar?.trim();
	if (!customName && !customAvatar) return data;
	return {
		...data,
		user: {
			...raw,
			name: customName || raw.name,
			image: customAvatar || raw.image
		}
	};
}

export interface SessionError {
	message?: string;
	status?: number;
	statusText?: string;
}

interface SessionState {
	data: SessionData | null;
	error: SessionError | null;
	isPending: boolean;
	isRefetching: boolean;
	refetch: () => Promise<void>;
}

function ssrUserToSessionData(ssrUser: SsrSessionUser | null | undefined): SessionData | null {
	if (!ssrUser?.id) return null;
	return applyCustomProfile({
		session: null,
		user: {
			id: ssrUser.id,
			name: ssrUser.name,
			email: ssrUser.email,
			image: ssrUser.image ?? null,
			telegramAvatar: ssrUser.telegramAvatar ?? null,
			telegramOidcUsername: ssrUser.telegramOidcUsername ?? null,
			discordAvatar: ssrUser.discordAvatar ?? null,
			discordUsername: ssrUser.discordUsername ?? null
		}
	});
}

/**
 * Reactive wrapper for better-auth session with offline resilience and SSR bootstrap:
 * 1. Instant hydration from SSR user (paired subdomains) or localStorage
 * 2. Cross-subdomain logout detection when online SSR reports unauthenticated
 * 3. Network errors retain cached credentials
 * 4. Invalidation occurs strictly on 401/403 or session expiration
 */
export function useSession(getSsrUser?: () => SsrSessionUser | null | undefined) {
	const atom = authClient.useSession;

	const cached = loadCachedSession();
	const serverState = atom.get() as unknown as SessionState;
	const ssrInitial = ssrUserToSessionData(getSsrUser?.());

	const initialData = applyCustomProfile(serverState?.data ?? ssrInitial ?? cached);
	let data = $state<SessionData | null>(initialData);
	let error = $state<SessionError | null>(serverState?.error ?? null);
	let isPending = $state(initialData ? false : (serverState?.isPending ?? true));
	let ssrHadUser = Boolean(ssrInitial?.user?.id);
	let liveSessionConfirmed = Boolean(serverState?.data?.user?.id);

	function syncState(state: SessionState) {
		// Do not read `data` reactively inside this function: it is called from an
		// $effect. Reading the same state after writing it makes the effect loop.
		let nextUserId: string | null | undefined;
		const ssrFallback = ssrUserToSessionData(getSsrUser?.());

		if (state.data) {
			data = applyCustomProfile(state.data);
			error = null;
			isPending = false;
			nextUserId = state.data.user?.id ?? null;
			liveSessionConfirmed = Boolean(nextUserId);
			saveCachedSession(state.data);
		} else if (state.error) {
			error = state.error;
			isPending = false;
			const status = state.error.status;
			// Explicit unauthorized status
			if (status === 401 || status === 403) {
				data = null;
				nextUserId = null;
				liveSessionConfirmed = false;
				clearCachedSession();
			} else {
				// Network or offline issue: preserve cache or SSR user
				const validCached = loadCachedSession() ?? ssrFallback;
				if (validCached) {
					data = validCached;
					nextUserId = validCached.user?.id ?? null;
				}
			}
		} else if (state.data === null && !state.isPending) {
			// Unauthenticated response
			isPending = false;
			if (typeof navigator !== 'undefined' && navigator.onLine) {
				data = null;
				nextUserId = null;
				liveSessionConfirmed = false;
				clearCachedSession();
			} else {
				const validCached = loadCachedSession() ?? ssrFallback;
				if (validCached) {
					data = validCached;
					nextUserId = validCached.user?.id ?? null;
				}
			}
		} else {
			if (ssrFallback) {
				data = ssrFallback;
				nextUserId = ssrFallback.user?.id ?? null;
				isPending = false;
			} else {
				isPending = state.isPending;
			}
		}

		if (nextUserId !== undefined) void reconcileSessionIdentity(nextUserId);
	}

	// Detect cross-subdomain logout immediately when SSR returns unauthenticated while online.
	$effect(() => {
		if (!getSsrUser) return;
		const ssrUser = getSsrUser();
		if (ssrUser === undefined) return;
		if (ssrUser === null) {
			const hadSsrUser = ssrHadUser;
			ssrHadUser = false;
			// Do not treat an already-null SSR payload (e.g. after invalidateAll() on a
			// client-authenticated session) as a cross-subdomain logout once better-auth
			// has confirmed a live session.
			if (
				typeof navigator !== 'undefined' &&
				navigator.onLine &&
				knownSessionUserId &&
				(hadSsrUser || !liveSessionConfirmed)
			) {
				liveSessionConfirmed = false;
				data = null;
				isPending = false;
				clearCachedSession();
				clearCachedAccounts();
				void reconcileSessionIdentity(null);
			}
		} else {
			ssrHadUser = true;
			const liveData = (atom.get() as unknown as SessionState)?.data;
			if (!liveData && (!knownSessionUserId || knownSessionUserId === ssrUser.id)) {
				const seeded = ssrUserToSessionData(ssrUser);
				if (seeded) {
					data = seeded;
					isPending = false;
					void reconcileSessionIdentity(ssrUser.id);
				}
			}
		}
	});

	$effect(() => {
		syncState(atom.get() as unknown as SessionState);
		const unsubscribe = atom.listen((next: SessionState) => {
			syncState(next);
		});
		return unsubscribe;
	});

	// Strict expiration check based on system clock
	const isExpired = $derived.by(() => {
		const rawExpires = data?.session?.expiresAt;
		if (!rawExpires) return false;
		const expiresMs =
			rawExpires instanceof Date ? rawExpires.getTime() : Date.parse(String(rawExpires));
		return Number.isFinite(expiresMs) && expiresMs <= Date.now();
	});

	$effect(() => {
		if (isExpired) {
			data = null;
			clearCachedSession();
			void reconcileSessionIdentity(null);
		}
	});

	return {
		get data() {
			return isExpired ? null : data;
		},
		get user() {
			return isExpired ? null : (data?.user ?? null);
		},
		get session() {
			return isExpired ? null : (data?.session ?? null);
		},
		get isPending() {
			return isPending;
		},
		get error() {
			return error;
		},
		refetch: async () => {
			try {
				await atom.get().refetch();
			} catch (e) {
				log.warn('Ошибка refetch:', e);
			}
		},
		signOut: async () => {
			guestAdoption.cancel();

			// Flush current user's pending mutations while the session cookie is
			// still valid. If offline, cleanup below still wins for privacy.
			try {
				if (typeof navigator !== 'undefined' && navigator.onLine) {
					const [
						{ likeService },
						{ flushBookmarkQueue },
						{ flushPreferencesQueue, clearPendingPreferencesTimer },
						{ progressSync },
						{ historyService },
						{ listeningTracker },
						{ broadcastProgressSync }
					] = await Promise.all([
						import('./services/likeService'),
						import('./services/bookmarkSync'),
						import('./services/preferencesSync'),
						import('./services/progressSync.svelte'),
						import('./services/historyService.svelte'),
						import('./services/listeningTracker.svelte'),
						import('./services/broadcastProgressSync')
					]);

					await listeningTracker.flush().catch(() => {});
					await progressSync.flushImmediately().catch(() => {});
					await progressSync.flushOfflineQueue().catch(() => {});
					await Promise.allSettled([
						historyService.flushHistoryQueue(),
						likeService.syncLikesQueue(),
						flushBookmarkQueue(),
						flushPreferencesQueue(),
						listeningTracker.flushOfflineQueue(),
						broadcastProgressSync.flush()
					]);
					clearPendingPreferencesTimer();
					progressSync.clearPending();
					listeningTracker.reset();
					(broadcastProgressSync as { clear?: () => void }).clear?.();
				} else {
					const [
						{ clearPendingPreferencesTimer },
						{ progressSync },
						{ listeningTracker },
						{ broadcastProgressSync }
					] = await Promise.all([
						import('./services/preferencesSync'),
						import('./services/progressSync.svelte'),
						import('./services/listeningTracker.svelte'),
						import('./services/broadcastProgressSync')
					]);
					clearPendingPreferencesTimer();
					progressSync.clearPending();
					listeningTracker.reset();
					(broadcastProgressSync as { clear?: () => void }).clear?.();
				}
			} catch (e) {
				log.warn('Ошибка flush перед signOut:', e);
			}

			try {
				await authClient.signOut();
			} catch (e) {
				log.warn('Ошибка signOut на сервере:', e);
			} finally {
				// Local personal data must never survive into a guest session or
				// another account, even if the server signOut failed offline.
				const { historyService } = await import('./services/historyService.svelte');
				historyService.resetActiveSession();
				await clearSessionLocalState();
				await clearAudioLocalState();
				if (typeof caches !== 'undefined') {
					await caches.delete('pages-cache').catch(() => {});
					await caches.delete('pages-auth-cache').catch(() => {});
				}
				knownSessionUserId = null;
				clearCachedSession();
				clearCachedAccounts();
				data = null;
			}
		}
	};
}
