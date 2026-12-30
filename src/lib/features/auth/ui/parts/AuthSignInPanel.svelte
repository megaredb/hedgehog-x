<script lang="ts">
	import { onMount } from 'svelte';
	import { Fingerprint } from '@lucide/svelte';
	import {
		startAuthentication,
		type PublicKeyCredentialRequestOptionsJSON
	} from '@simplewebauthn/browser';
	import { Button } from '$lib/shared/ui/button';
	import { authClient } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';
	import { rememberPasskeyDeviceCredential } from '$lib/shared/lib/passkey-device';
	import { reportPasskeyFailure } from '$lib/shared/lib/passkey-diagnostics';
	import type { AuthProvider } from '$lib/features/auth/providers';
	import AuthProviderList from './AuthProviderList.svelte';
	import AuthLegalNotice from './AuthLegalNotice.svelte';
	import AuthErrorModal from './AuthErrorModal.svelte';

	interface Props {
		returnTo: string;
	}

	let { returnTo }: Props = $props();

	let isSubmitting = $state<string | null>(null);
	let errorMessage = $state<string | null>(null);
	let errorModalOpen = $state(false);
	let passkeyStatus = $state<string | null>(null);
	let passkeyOptions = $state<PublicKeyCredentialRequestOptionsJSON | null>(null);
	let passkeyOptionsAt = 0;
	let passkeyOptionsPromise: Promise<boolean> | null = null;
	let passkeyOptionsLoading = $state(true);

	const PASSKEY_OPTIONS_FRESH_MS = 50_000;

	function showError(message: string) {
		errorMessage = message;
		errorModalOpen = true;
	}

	async function fetchPasskeyOptions(): Promise<boolean> {
		if (passkeyOptionsPromise) return passkeyOptionsPromise;
		passkeyOptionsPromise = (async () => {
			try {
				const response = await fetch('/api/auth/passkey/generate-authenticate-options', {
					credentials: 'include',
					headers: { accept: 'application/json' },
					cache: 'no-store'
				});
				if (!response.ok) {
					reportPasskeyFailure('sign-in', 'options', {
						name: 'OptionsHttpError',
						code: String(response.status),
						message: 'generate-authenticate-options failed'
					});
					return false;
				}
				const data = (await response.json()) as PublicKeyCredentialRequestOptionsJSON;
				if (!data || typeof data.challenge !== 'string') return false;
				passkeyOptions = data;
				passkeyOptionsAt = Date.now();
				return true;
			} catch {
				return false;
			} finally {
				passkeyOptionsPromise = null;
			}
		})();
		return passkeyOptionsPromise;
	}

	onMount(() => {
		passkeyOptionsLoading = true;
		void fetchPasskeyOptions().finally(() => {
			passkeyOptionsLoading = false;
		});
	});

	function passkeyErrorMessage(error: unknown): string {
		const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
		const name = error instanceof Error ? error.name : '';
		if (code === 'ERROR_CEREMONY_ABORTED' || name === 'NotAllowedError') {
			return strings.auth.passkeySignInCancelled;
		}
		return strings.auth.passkeySignInFailed;
	}

	async function startPasskey() {
		if (isSubmitting) return;
		errorMessage = null;
		passkeyStatus = null;
		const options = passkeyOptions;
		const optionsAreFresh =
			Boolean(options) && Date.now() - passkeyOptionsAt < PASSKEY_OPTIONS_FRESH_MS;
		if (!options || !optionsAreFresh) {
			// Safari/iOS only opens the passkey sheet when navigator.credentials.get() is
			// called during the click gesture. Fetching the challenge first means the
			// next click can call WebAuthn directly.
			isSubmitting = 'passkey';
			passkeyOptions = null;
			const fetched = await fetchPasskeyOptions();
			isSubmitting = null;
			passkeyStatus = fetched ? strings.auth.passkeySignInRetry : strings.auth.passkeySignInFailed;
			return;
		}
		isSubmitting = 'passkey';
		passkeyOptions = null;
		let userActivationAtCall: boolean | null = null;
		try {
			userActivationAtCall =
				typeof navigator !== 'undefined' ? (navigator.userActivation?.isActive ?? null) : null;
			const assertion = await startAuthentication({
				optionsJSON: options,
				useBrowserAutofill: false
			});
			const verifyResponse = await fetch('/api/auth/passkey/verify-authentication', {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					response: {
						id: assertion.id,
						rawId: assertion.rawId,
						response: assertion.response,
						type: assertion.type,
						authenticatorAttachment: assertion.authenticatorAttachment
					}
				})
			});
			const payload = (await verifyResponse.json().catch(() => null)) as {
				error?: unknown;
				code?: string;
				message?: string;
				user?: { id?: string } | null;
			} | null;
			if (!verifyResponse.ok || !payload || payload.error) {
				reportPasskeyFailure(
					'sign-in',
					'verify',
					{
						name: 'VerifyPasskeyError',
						code: payload?.code ?? String(verifyResponse.status),
						message: payload?.message ?? 'verify-authentication failed'
					},
					`userActivationAtCall=${String(userActivationAtCall)}`
				);
				showError(strings.auth.passkeySignInFailed);
				isSubmitting = null;
				void fetchPasskeyOptions();
				return;
			}
			if (payload.user?.id) {
				rememberPasskeyDeviceCredential(payload.user.id, assertion.id);
			}
			window.location.assign(new URL(returnTo || '/', window.location.origin).href);
		} catch (error) {
			reportPasskeyFailure(
				'sign-in',
				'webauthn',
				error,
				`userActivationAtCall=${String(userActivationAtCall)}`
			);
			showError(passkeyErrorMessage(error));
			isSubmitting = null;
			void fetchPasskeyOptions();
		}
	}

	async function startOAuth(provider: AuthProvider) {
		if (isSubmitting) return;
		isSubmitting = provider.id;
		errorMessage = null;
		try {
			const result = (await authClient.signIn.social({
				provider: provider.id,
				callbackURL: new URL(returnTo || '/', window.location.origin).href
			})) as unknown as {
				data?: { url?: string; redirect?: boolean } | null;
				error?: { message?: string } | null;
			};
			if (result.error) {
				showError(result.error.message || strings.auth.signInFailed);
				isSubmitting = null;
				return;
			}
			const url = result.data?.url;
			if (url) {
				window.location.href = url;
				return;
			}
			isSubmitting = null;
		} catch {
			showError(strings.auth.signInFailed);
			isSubmitting = null;
		}
	}
</script>

<div class="space-y-3">
	<Button
		type="button"
		variant="outline"
		class="h-11 w-full gap-2 text-sm font-semibold"
		onclick={() => void startPasskey()}
		loading={isSubmitting === 'passkey' || passkeyOptionsLoading}
		disabled={Boolean(isSubmitting) || passkeyOptionsLoading}
	>
		<Fingerprint class="h-4 w-4" />
		{strings.auth.passkeySignIn}
	</Button>
	{#if passkeyStatus}
		<p class="text-center text-xs text-muted-foreground" role="status">{passkeyStatus}</p>
	{/if}
	<p class="text-center text-[11px] leading-snug text-muted-foreground">
		{strings.auth.passkeySignInHint}
	</p>

	<div class="flex items-center gap-3 text-[11px] text-muted-foreground">
		<span class="h-px flex-1 bg-border"></span>
		<span>или</span>
		<span class="h-px flex-1 bg-border"></span>
	</div>

	<AuthProviderList submitting={isSubmitting} onSelect={startOAuth} />
	<AuthLegalNotice />
</div>

<AuthErrorModal bind:open={errorModalOpen} message={errorMessage ?? ''} />
