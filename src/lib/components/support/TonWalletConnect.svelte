<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import TonIcon from '$lib/components/ui/brand-icons/TonIcon.svelte';
	import { Check, Copy, LogOut, Loader2 } from '@lucide/svelte';
	import type { ConnectedWallet, TonConnectUI } from '@tonconnect/ui';
	import { tonWalletBrand, updateTonWallet } from '$lib/client/ton-wallet-state.svelte';
	import { linkTonWallet, type TonProofPayload } from '$lib/client/wallet-link';
	import { toFriendlyTonAddress } from '$lib/utils/ton-address';
	import { strings } from '$lib/constants/strings';

	let { manifestUrl = '' }: { manifestUrl?: string } = $props();

	type Status = 'loading' | 'ready' | 'opening' | 'error';
	let status = $state<Status>('loading');
	let wallet = $state<ConnectedWallet | null>(null);
	let verified = $state(false);
	let verifying = $state(false);
	let submittedProof = '';
	let error = $state('');
	let copied = $state(false);
	const displayAddress = $derived(wallet ? toFriendlyTonAddress(wallet.account.address) : '');
	const walletAppName = $derived.by(() => {
		if (!wallet) return '';
		const brand = tonWalletBrand(wallet.device.appName);
		if (brand === 'walt') return 'Walt';
		if (brand === 'telegram') return 'Telegram';
		return wallet.device.appName || strings.support.tonWalletFallback;
	});
	let tonConnect = $state<TonConnectUI | null>(null);
	let unsubscribe: (() => void) | null = null;
	const OFFLINE_WALLET_MESSAGE = strings.support.tonOfflineMessage;

	function manifestCandidates(): string[] {
		const configured = manifestUrl.trim();
		const origin = `${window.location.origin}/tonconnect-manifest.json`;
		const isLocal =
			window.location.hostname === 'localhost' ||
			window.location.hostname === '127.0.0.1' ||
			window.location.hostname === '[::1]';
		const preferConfigured =
			configured.startsWith('https:') && location.protocol === 'http:' && !isLocal;
		return [
			...new Set([
				...(preferConfigured ? [configured] : []),
				origin,
				...(configured ? [configured] : [])
			])
		];
	}

	async function resolveManifestUrl(): Promise<string> {
		const candidates = manifestCandidates();
		for (const candidate of candidates) {
			try {
				const response = await fetch(candidate, { cache: 'no-store' });
				if (!response.ok) continue;
				const manifest = (await response.json()) as { url?: unknown; iconUrl?: unknown };
				if (typeof manifest.url === 'string' && typeof manifest.iconUrl === 'string')
					return candidate;
			} catch {
				// Try the next manifest URL.
			}
		}
		return candidates[0] ?? `${window.location.origin}/tonconnect-manifest.json`;
	}

	function errorText(value: unknown): string {
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			return OFFLINE_WALLET_MESSAGE;
		}
		const message =
			value instanceof Error
				? value.message
				: typeof value === 'string'
					? value
					: strings.support.tonConnectFailed;
		if (/manifest/i.test(message)) {
			return strings.support.tonManifestError;
		}
		if (/importing a module script|failed to fetch|networkerror|network request/i.test(message)) {
			return OFFLINE_WALLET_MESSAGE;
		}
		return message || strings.support.tonConnectFailed;
	}

	onMount(() => {
		let cancelled = false;
		let activeClient: TonConnectUI | null = null;
		const closeModalOnPageHide = () => activeClient?.closeModal();
		const syncOnline = () => {
			if (!navigator.onLine) {
				status = 'error';
				error = OFFLINE_WALLET_MESSAGE;
			}
		};
		window.addEventListener('online', syncOnline);
		window.addEventListener('offline', syncOnline);
		window.addEventListener('pagehide', closeModalOnPageHide);
		if (!navigator.onLine) {
			status = 'error';
			error = OFFLINE_WALLET_MESSAGE;
			return () => {
				window.removeEventListener('online', syncOnline);
				window.removeEventListener('offline', syncOnline);
				window.removeEventListener('pagehide', closeModalOnPageHide);
			};
		}
		void (async () => {
			try {
				const { THEME, TonConnectUI: TonConnectUIClass } = await import('@tonconnect/ui');
				if (cancelled) return;
				const client = new TonConnectUIClass({
					manifestUrl: await resolveManifestUrl(),
					language: 'ru',
					analytics: { mode: 'off' },
					uiPreferences: { theme: THEME.DARK }
				});
				if (cancelled) {
					void client.disconnect();
					client.closeModal();
					return;
				}
				activeClient = client;
				tonConnect = client;
				unsubscribe = client.onStatusChange(
					(next) => {
						wallet = next;
						publishWallet(next);
						status = 'ready';
						if (next) void handleConnected(next);
					},
					(nextError) => {
						error = errorText(nextError);
						status = 'error';
					}
				);
				await client.connectionRestored;
				if (!cancelled) {
					wallet = client.wallet as ConnectedWallet | null;
					publishWallet(wallet);
					status = 'ready';
					if (wallet) void checkVerified(wallet);
				}
			} catch (initError) {
				if (!cancelled) {
					error = errorText(initError);
					status = 'error';
				}
			}
		})();
		return () => {
			cancelled = true;
			unsubscribe?.();
			// TonConnectUI mounts its modal outside this component and locks body
			// scrolling (position: fixed + overflow) while it is open. Route
			// changes unmount us without touching that modal, so close it
			// explicitly or the next page stays unscrollable (notably in
			// Telegram's in-app browser after returning from the wallet).
			activeClient?.closeModal();
			window.removeEventListener('online', syncOnline);
			window.removeEventListener('offline', syncOnline);
			window.removeEventListener('pagehide', closeModalOnPageHide);
		};
	});

	async function connect() {
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			error = OFFLINE_WALLET_MESSAGE;
			status = 'error';
			return;
		}
		if (!tonConnect) return;
		error = '';
		status = 'opening';
		submittedProof = '';
		verified = false;
		try {
			if (tonConnect.connected) await tonConnect.disconnect();
			const response = await fetch('/api/user/wallets/proof', {
				headers: { Accept: 'application/json' }
			});
			const data = (await response.json().catch(() => null)) as { nonce?: string } | null;
			if (!response.ok || !data?.nonce) {
				throw new Error(strings.support.tonProofSignInError);
			}
			tonConnect.setConnectRequestParameters({
				state: 'ready',
				value: { tonProof: data.nonce }
			});
			await tonConnect.openModal();
			status = 'ready';
		} catch (connectError) {
			error = errorText(connectError);
			status = 'error';
		}
	}

	async function disconnect() {
		if (!tonConnect) return;
		try {
			await tonConnect.disconnect();
			wallet = null;
			verified = false;
			publishWallet(null);
		} catch (disconnectError) {
			error = errorText(disconnectError);
		}
	}

	async function copyAddress() {
		if (!wallet?.account.address) return;
		try {
			await navigator.clipboard.writeText(displayAddress);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			// Clipboard access may be unavailable.
		}
	}

	function publishWallet(next: ConnectedWallet | null) {
		const address = next ? toFriendlyTonAddress(next.account.address) : '';
		updateTonWallet(next ? { address, appName: next.device.appName } : null);
		if (!next) verified = false;
	}

	function extractProof(next: ConnectedWallet): TonProofPayload | null {
		const connectItems = (
			next as unknown as {
				connectItems?: { tonProof?: { proof?: TonProofPayload } };
			}
		).connectItems;
		const proof = connectItems?.tonProof;
		return proof && typeof proof === 'object' && proof.proof ? proof.proof : null;
	}

	async function handleConnected(next: ConnectedWallet) {
		const proof = extractProof(next);
		if (proof) {
			await submitProof(next, proof);
			return;
		}
		await checkVerified(next);
	}

	async function submitProof(next: ConnectedWallet, proof: TonProofPayload) {
		if (submittedProof === proof.signature) return;
		submittedProof = proof.signature;
		verifying = true;
		const address = toFriendlyTonAddress(next.account.address);
		const result = await linkTonWallet(address, next.device.appName, proof);
		verifying = false;
		if (result.ok) {
			verified = true;
			error = '';
			return;
		}
		verified = false;
		error = result.error ?? strings.support.tonVerifyFailed;
	}

	async function checkVerified(next: ConnectedWallet) {
		try {
			const response = await fetch('/api/user/wallets', {
				headers: { Accept: 'application/json' }
			});
			if (!response.ok) return;
			const data = (await response.json()) as {
				wallets?: Array<{ address?: string; verified?: boolean }>;
			};
			const address = toFriendlyTonAddress(next.account.address);
			verified = Boolean(data.wallets?.some((item) => item.address === address && item.verified));
		} catch {
			// Offline: keep the unverified state and offer the button.
		}
	}

	async function verifyWallet() {
		if (!tonConnect) return;
		await tonConnect.disconnect();
		wallet = null;
		publishWallet(null);
		await connect();
	}

	function shortAddress(address: string): string {
		return address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
	}

	function networkName(chain: string): string {
		if (chain === '-239') return 'TON Mainnet';
		if (chain === '-3') return 'TON Testnet';
		return chain;
	}
</script>

<div
	class="relative overflow-hidden rounded-xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-white to-slate-50 p-4 shadow-[0_18px_50px_rgba(14,116,144,0.10)] dark:border-sky-400/20 dark:from-sky-950/95 dark:via-slate-950 dark:to-slate-950 dark:shadow-[0_18px_50px_rgba(0,0,0,0.22)]"
	title={strings.support.tonHttpsTooltip}
>
	<div
		class="pointer-events-none absolute -top-20 -right-16 h-52 w-52 rounded-full bg-sky-400/15 blur-3xl dark:bg-sky-500/20"
	></div>

	<div class="relative flex min-w-0 items-center gap-3">
		<div
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-sky-700 text-white shadow-[0_8px_24px_rgba(0,152,234,0.28)] ring-1 ring-sky-900/10 dark:ring-white/20"
		>
			<TonIcon size={22} />
		</div>

		{#if wallet}
			<div class="min-w-0 flex-1">
				<div class="flex min-w-0 items-center gap-2">
					<h2 class="truncate text-sm font-semibold">{strings.support.tonConnectedHeading}</h2>
					<span
						class={verified
							? 'hidden shrink-0 items-center gap-1 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-semibold text-emerald-700 sm:inline-flex dark:border-emerald-400/20 dark:text-emerald-400'
							: 'hidden shrink-0 items-center gap-1 rounded-full border border-amber-600/20 bg-amber-500/10 px-2 py-0.5 text-[9px] font-semibold text-amber-700 sm:inline-flex dark:border-amber-400/20 dark:text-amber-400'}
					>
						<span
							class={verified
								? 'h-1 w-1 rounded-full bg-emerald-500 dark:bg-emerald-400'
								: 'h-1 w-1 rounded-full bg-amber-500 dark:bg-amber-400'}
						></span>
						{verified ? strings.support.tonVerified : strings.support.tonNotVerified}
					</span>
				</div>
				<p class="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
					<span class="font-mono font-medium text-foreground/90"
						>{shortAddress(displayAddress)}</span
					>
					<span class="truncate">· {walletAppName} · {networkName(wallet.account.chain)}</span>
				</p>
			</div>

			<div class="flex shrink-0 items-center gap-1">
				{#if !verified}
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="h-8 gap-1 px-2 text-[11px]"
						disabled={verifying || status === 'opening'}
						onclick={verifyWallet}
					>
						{#if verifying}<Loader2 class="h-3.5 w-3.5 animate-spin" />{/if}
						{strings.support.tonVerifyBtn}
					</Button>
				{/if}
				<Button
					type="button"
					variant="ghost"
					size="icon"
					class="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
					onclick={copyAddress}
					aria-label={strings.broadcasts.qrCopyAddressLabel}
					title={copied ? strings.share.copied : strings.broadcasts.qrCopyAddressLabel}
				>
					{#if copied}<Check class="h-4 w-4" />{:else}<Copy class="h-4 w-4" />{/if}
				</Button>

				<Button
					type="button"
					variant="ghost"
					size="icon"
					class="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
					onclick={disconnect}
					aria-label={strings.support.tonDisconnectAria}
					title={strings.support.tonDisconnectAria}
				>
					<LogOut class="h-4 w-4" />
				</Button>
			</div>
		{:else}
			<div class="min-w-0 flex-1">
				<div class="flex min-w-0 items-center gap-2">
					<h2 class="truncate text-sm font-semibold">{strings.support.tonCryptoHeading}</h2>
				</div>
				<p class="mt-0.5 truncate text-xs text-muted-foreground">
					<span aria-live="polite">
						{#if status === 'loading'}Загружаем TON Connect…{:else if status === 'opening'}Открываем
							кошелёк…{:else}{strings.support.tonConnectHint}{/if}
					</span>
				</p>
			</div>

			<Button
				type="button"
				class="h-9 shrink-0 gap-2 rounded-full px-4 text-xs font-semibold shadow-[0_8px_24px_rgba(0,152,234,0.22)]"
				disabled={status === 'loading' || status === 'opening' || !tonConnect}
				onclick={connect}
			>
				{#if status === 'loading' || status === 'opening'}<Loader2
						class="h-4 w-4 animate-spin"
					/>{/if}
				{strings.support.tonConnectBtn}
			</Button>
		{/if}
	</div>

	{#if error}
		<p class="relative mt-2 text-xs leading-relaxed text-destructive">{error}</p>
	{/if}
</div>
