<script lang="ts">
	import { onMount } from 'svelte';
	import type { ConnectedWallet, TonConnectUI } from '@tonconnect/ui';
	import { linkTonWallet, tonWalletBrand, updateTonWallet } from '$lib/features/client';
	import type { TonProofPayload } from '$lib/features/client';
	import { toFriendlyTonAddress } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import {
		TonWalletConnected,
		TonWalletDisconnected,
		TonWalletShell,
		fetchTonWalletVerified,
		extractTonProof,
		requestTonProofNonce,
		resolveTonManifestUrl,
		tonChainLabel,
		tonManifestCandidates,
		tonWalletBrandLabel,
		tonWalletErrorText,
		type TonWalletConnectStatus
	} from './modal-parts';

	let { manifestUrl = '' }: { manifestUrl?: string } = $props();

	let status = $state<TonWalletConnectStatus>('loading');
	let wallet = $state<ConnectedWallet | null>(null);
	let verified = $state(false);
	let verifying = $state(false);
	let submittedProof = '';
	let error = $state('');
	let copied = $state(false);
	const displayAddress = $derived(wallet ? toFriendlyTonAddress(wallet.account.address) : '');
	const walletAppName = $derived.by(() => {
		if (!wallet) return '';
		return tonWalletBrandLabel(tonWalletBrand(wallet.device.appName), wallet.device.appName);
	});
	let tonConnect = $state<TonConnectUI | null>(null);
	let unsubscribe: (() => void) | null = null;
	const OFFLINE_WALLET_MESSAGE = strings.support.tonOfflineMessage;

	function manifestCandidates(): string[] {
		return tonManifestCandidates({
			manifestUrl,
			origin: window.location.origin,
			protocol: window.location.protocol,
			hostname: window.location.hostname
		});
	}

	function resolveManifestUrl(): Promise<string> {
		return resolveTonManifestUrl(manifestCandidates());
	}

	function errorText(value: unknown): string {
		return tonWalletErrorText(value, typeof navigator === 'undefined' ? true : navigator.onLine);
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
			const nonce = await requestTonProofNonce();
			tonConnect.setConnectRequestParameters({
				state: 'ready',
				value: { tonProof: nonce }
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

	async function handleConnected(next: ConnectedWallet) {
		const proof = extractTonProof(next);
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
		const address = toFriendlyTonAddress(next.account.address);
		const nextVerified = await fetchTonWalletVerified(address);
		if (nextVerified !== null) verified = nextVerified;
	}

	async function verifyWallet() {
		if (!tonConnect) return;
		await tonConnect.disconnect();
		wallet = null;
		publishWallet(null);
		await connect();
	}
</script>

<TonWalletShell {error}>
	{#if wallet}
		<TonWalletConnected
			address={displayAddress}
			appLabel={walletAppName}
			networkLabel={tonChainLabel(wallet.account.chain)}
			{verified}
			{verifying}
			opening={status === 'opening'}
			{copied}
			onVerify={verifyWallet}
			onCopy={copyAddress}
			onDisconnect={disconnect}
		/>
	{:else}
		<TonWalletDisconnected {status} canConnect={Boolean(tonConnect)} onConnect={connect} />
	{/if}
</TonWalletShell>
