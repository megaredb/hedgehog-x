import { authClient } from '$lib/features/client/authClient';
import { strings } from '$lib/shared/constants';
import {
	loadCachedAccounts,
	saveCachedAccounts,
	clearCachedAccounts,
	clearCachedSession
} from '$lib/features/client/auth-storage';

/** External OAuth account linked to the user */
export interface LinkedAccount {
	id: string;
	providerId: string;
	accountId: string;
	userId: string;
	createdAt: Date;
	updatedAt: Date;
	scopes?: string[] | null;
}

/**
 * Hook: list of linked sign-in methods (OAuth accounts) with offline cache support.
 */
export function useAccounts() {
	let accounts = $state<LinkedAccount[]>(loadCachedAccounts());
	let isLoading = $state(false);
	let error = $state<string | null>(null);
	let isPending = $state<'link' | 'unlink' | 'delete' | null>(null);

	async function load() {
		// When offline, use locally cached sign-in methods immediately
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			const cached = loadCachedAccounts();
			if (cached.length > 0) {
				accounts = cached;
			}
			return;
		}

		isLoading = true;
		error = null;
		try {
			const res = await authClient.listAccounts();
			if (res.error) {
				const status = (res.error as { status?: number })?.status;
				if (status === 401 || status === 403) {
					accounts = [];
					clearCachedAccounts();
					clearCachedSession();
				} else {
					// Network or server error - retain local cache
					const cached = loadCachedAccounts();
					if (cached.length > 0) {
						accounts = cached;
					} else {
						console.warn('[accounts] Failed to load sign-in methods:', res.error.message);
						error = strings.profile.loadErrorFallback;
					}
				}
				return;
			}
			const data = res.data;
			const list = Array.isArray(data) ? (data as LinkedAccount[]) : [];
			accounts = list;
			saveCachedAccounts(list);
		} catch (e) {
			const cached = loadCachedAccounts();
			if (cached.length > 0) {
				accounts = cached;
			} else {
				console.warn('[accounts] Failed to load sign-in methods:', e);
				error = strings.profile.loadErrorFallback;
			}
		} finally {
			isLoading = false;
		}
	}

	/** Link OAuth provider to current user */
	async function link(providerId: string, callbackURL = '/'): Promise<string | null> {
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			error = strings.profile.linkOffline;
			return null;
		}

		isPending = 'link';
		error = null;
		try {
			const res = await authClient.$fetch('/link-social', {
				method: 'POST',
				body: { provider: providerId, callbackURL }
			});
			const result = res as unknown as {
				data?: { url?: string; redirect?: boolean; status?: boolean } | null;
				error?: { message?: string } | null;
			};
			if (result.error || !result.data) {
				console.warn('[accounts] Failed to link account:', result.error?.message);
				error = strings.profile.linkErrorFallback;
				return null;
			}
			return result.data.url ?? null;
		} catch (e) {
			console.warn('[accounts] Failed to link account:', e);
			error = strings.profile.linkErrorFallback;
			return null;
		} finally {
			isPending = null;
		}
	}

	/** Unlink OAuth provider from current user */
	async function unlink(providerId: string): Promise<boolean> {
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			error = strings.profile.unlinkOffline;
			return false;
		}

		if (accounts.length <= 1) {
			error = strings.profile.cannotUnlinkLast;
			return false;
		}
		const target = accounts.find((a) => a.providerId === providerId);
		isPending = 'unlink';
		error = null;
		try {
			const res = await authClient.unlinkAccount({
				providerId,
				accountId: target?.accountId
			});
			if (res.error) {
				console.warn('[accounts] Failed to unlink account:', res.error.message);
				error = strings.profile.unlinkErrorFallback;
				return false;
			}
			accounts = accounts.filter((a) => a.providerId !== providerId);
			saveCachedAccounts(accounts);
			return true;
		} catch (e) {
			console.warn('[accounts] Failed to unlink account:', e);
			error = strings.profile.unlinkErrorFallback;
			return false;
		} finally {
			isPending = null;
		}
	}

	/** Permanently delete account and all user data */
	async function deleteAccount(): Promise<boolean> {
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			error = strings.profile.deleteOffline;
			return false;
		}

		isPending = 'delete';
		error = null;
		try {
			const res = await fetch('/api/user/delete', { method: 'POST' });
			if (!res.ok) {
				console.warn('[accounts] Failed to delete account:', res.status);
				error = strings.profile.deleteErrorFallback;
				return false;
			}
			accounts = [];
			clearCachedAccounts();
			clearCachedSession();
			return true;
		} catch (e) {
			console.warn('[accounts] Failed to delete account:', e);
			error = strings.profile.deleteErrorFallback;
			return false;
		} finally {
			isPending = null;
		}
	}

	return {
		get accounts() {
			return accounts;
		},
		get isLoading() {
			return isLoading;
		},
		get error() {
			return error;
		},
		get isPending() {
			return isPending;
		},
		load,
		link,
		unlink,
		deleteAccount
	};
}
