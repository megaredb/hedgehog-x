<script lang="ts">
	import { onMount } from 'svelte';
	import {
		startRegistration,
		type PublicKeyCredentialCreationOptionsJSON
	} from '@simplewebauthn/browser';
	import { resolve } from '$app/paths';
	import { Fingerprint, Plus, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Card } from '$lib/shared/ui/card';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { authClient, useSession } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';
	import {
		confirmPasskeyOnDevice,
		readPasskeyDeviceCredential,
		rememberPasskeyDeviceCredential
	} from '$lib/shared/lib/passkey-device';
	import {
		getPasskeyErrorDetails,
		reportPasskeyFailure
	} from '$lib/shared/lib/passkey-diagnostics';

	interface PasskeyRecord {
		id: string;
		credentialID?: string | null;
	}

	interface Props {
		online: boolean;
		userId: string | null;
	}

	let { online, userId }: Props = $props();

	const session = useSession();

	let passkeys = $state<PasskeyRecord[]>([]);
	let loading = $state(true);
	let adding = $state(false);
	let deleting = $state(false);
	let supported = $state(true);
	let errorMessage = $state<string | null>(null);
	let deviceCredentialId = $state<string | null>(null);
	const deviceHasPasskey = $derived(Boolean(deviceCredentialId));
	let needsFreshLogin = $state(false);
	let reauthenticating = $state(false);
	let deleteTarget = $state<PasskeyRecord | null>(null);
	let deleteOpen = $state(false);
	let registerOptions = $state<PublicKeyCredentialCreationOptionsJSON | null>(null);
	let registerOptionsAt = 0;
	let registerOptionsPromise: Promise<boolean> | null = null;
	let registerOptionsFailure = $state<'SESSION_NOT_FRESH' | 'failed' | null>(null);

	onMount(() => {
		deviceCredentialId = readPasskeyDeviceCredential(userId);
		supported =
			typeof window !== 'undefined' &&
			typeof window.PublicKeyCredential !== 'undefined' &&
			typeof navigator.credentials?.get === 'function';
		if (!supported) {
			loading = false;
			return;
		}
		void loadPasskeys();
	});

	async function loadPasskeys() {
		loading = true;
		try {
			const result = await authClient.passkey.listUserPasskeys();
			if (result.error) {
				errorMessage = result.error.message || strings.profile.passkeyAddFailed;
				passkeys = [];
			} else {
				passkeys = (result.data ?? []) as unknown as PasskeyRecord[];
				const knownCredentialId = confirmPasskeyOnDevice(userId, passkeys);
				deviceCredentialId = knownCredentialId ? readPasskeyDeviceCredential(userId) : null;
			}
		} catch {
			errorMessage = strings.profile.passkeyAddFailed;
		} finally {
			loading = false;
		}
		if (!deviceHasPasskey && supported) void prefetchRegisterOptions();
	}

	async function prefetchRegisterOptions(): Promise<boolean> {
		if (registerOptionsPromise) return registerOptionsPromise;
		registerOptionsPromise = (async () => {
			try {
				const response = await fetch(
					'/api/auth/passkey/generate-register-options?name=' +
						encodeURIComponent(strings.profile.passkeyDefaultName),
					{
						credentials: 'include',
						headers: { accept: 'application/json' },
						cache: 'no-store'
					}
				);
				const payload = (await response.json().catch(() => null)) as {
					challenge?: unknown;
					code?: unknown;
				} | null;
				if (!response.ok || typeof payload?.challenge !== 'string') {
					registerOptions = null;
					registerOptionsFailure =
						String(payload?.code ?? '') === 'SESSION_NOT_FRESH' ? 'SESSION_NOT_FRESH' : 'failed';
					if (registerOptionsFailure === 'failed') {
						reportPasskeyFailure('add', 'options', {
							name: 'OptionsHttpError',
							code: String(payload?.code ?? response.status),
							message: 'generate-register-options failed'
						});
					}
					return false;
				}
				registerOptions = payload as PublicKeyCredentialCreationOptionsJSON;
				registerOptionsAt = Date.now();
				registerOptionsFailure = null;
				return true;
			} catch {
				registerOptions = null;
				registerOptionsFailure = 'failed';
				return false;
			} finally {
				registerOptionsPromise = null;
			}
		})();
		return registerOptionsPromise;
	}

	function passkeyAddErrorMessage(error: unknown): string {
		const info = getPasskeyErrorDetails(error);
		if (
			info.code === 'ERROR_CEREMONY_ABORTED' ||
			info.name === 'NotAllowedError' ||
			info.code === 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY'
		) {
			return strings.profile.passkeyAddCancelled;
		}
		return strings.profile.passkeyAddFailed;
	}

	async function addPasskey() {
		if (adding || !online) return;
		errorMessage = null;
		needsFreshLogin = false;
		const options = registerOptions;
		const optionsAreFresh = Boolean(options) && Date.now() - registerOptionsAt < 50_000;
		if (!options || !optionsAreFresh) {
			if (registerOptionsFailure === 'SESSION_NOT_FRESH') {
				needsFreshLogin = true;
				errorMessage = strings.profile.passkeyFreshSessionRequired;
				return;
			}
			adding = true;
			const fetched = await prefetchRegisterOptions();
			adding = false;
			if (!fetched) {
				if (String(registerOptionsFailure) === 'SESSION_NOT_FRESH') {
					needsFreshLogin = true;
					errorMessage = strings.profile.passkeyFreshSessionRequired;
				} else {
					errorMessage = strings.profile.passkeyAddFailed;
				}
			} else {
				errorMessage = strings.profile.passkeyAddRetry;
			}
			return;
		}
		adding = true;
		registerOptions = null;
		let userActivationAtCall: boolean | null = null;
		try {
			userActivationAtCall =
				typeof navigator !== 'undefined' ? (navigator.userActivation?.isActive ?? null) : null;
			const attestation = await startRegistration({
				optionsJSON: options,
				useAutoRegister: false
			});
			const verifyResponse = await fetch('/api/auth/passkey/verify-registration', {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					response: {
						id: attestation.id,
						rawId: attestation.rawId,
						response: attestation.response,
						type: attestation.type,
						authenticatorAttachment: attestation.authenticatorAttachment
					},
					name: strings.profile.passkeyDefaultName
				})
			});
			const payload = (await verifyResponse.json().catch(() => null)) as {
				error?: unknown;
				code?: string;
				message?: string;
				credentialID?: unknown;
			} | null;
			if (!verifyResponse.ok || !payload || payload.error) {
				reportPasskeyFailure(
					'add',
					'verify',
					{
						name: 'VerifyPasskeyError',
						code: payload?.code ?? String(verifyResponse.status),
						message: payload?.message ?? 'verify-registration failed'
					},
					`userActivationAtCall=${String(userActivationAtCall)}`
				);
				if (payload?.code === 'SESSION_NOT_FRESH') {
					needsFreshLogin = true;
					errorMessage = strings.profile.passkeyFreshSessionRequired;
				} else {
					errorMessage = strings.profile.passkeyAddFailed;
				}
				void prefetchRegisterOptions();
				return;
			}
			if (typeof payload.credentialID === 'string' && payload.credentialID) {
				rememberPasskeyDeviceCredential(userId, payload.credentialID);
				deviceCredentialId = payload.credentialID;
			}
			registerOptionsFailure = null;
			await loadPasskeys();
		} catch (error) {
			reportPasskeyFailure(
				'add',
				'webauthn',
				error,
				`userActivationAtCall=${String(userActivationAtCall)}`
			);
			errorMessage = passkeyAddErrorMessage(error);
			void prefetchRegisterOptions();
		} finally {
			adding = false;
		}
	}

	async function reauthenticate() {
		if (reauthenticating) return;
		reauthenticating = true;
		await session.signOut();
		window.location.assign(resolve('/auth') + '?from=' + encodeURIComponent('/profile'));
	}

	function askDelete(passkey: PasskeyRecord) {
		deleteTarget = passkey;
		deleteOpen = true;
	}

	function cancelDelete() {
		deleteOpen = false;
		deleteTarget = null;
	}

	async function confirmDelete() {
		if (!deleteTarget || deleting) return;
		deleting = true;
		errorMessage = null;
		try {
			const result = await authClient.passkey.deletePasskey({ id: deleteTarget.id });
			if (result.error) {
				errorMessage = result.error.message || strings.profile.passkeyDeleteFailed;
				return;
			}
			deleteOpen = false;
			deleteTarget = null;
			await loadPasskeys();
		} catch {
			errorMessage = strings.profile.passkeyDeleteFailed;
		} finally {
			deleting = false;
		}
	}
</script>

<Card data-slot="profile-passkeys" class="p-4">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="flex min-w-0 items-start gap-3">
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted/60 text-muted-foreground"
			>
				<Fingerprint class="size-5 {deviceHasPasskey ? 'text-success-500' : ''}" />
			</div>
			<div class="min-w-0">
				<h3 class="font-medium">{strings.profile.passkeysHeading}</h3>
				<p class="text-xs text-muted-foreground">{strings.profile.passkeysSubtitle}</p>
			</div>
		</div>
		{#if supported}
			{#if deviceHasPasskey}
				<Button
					type="button"
					variant="outline"
					loading={deleting}
					disabled={!online || loading || deleting}
					onclick={() => {
						const target = passkeys.find((passkey) => passkey.credentialID === deviceCredentialId);
						if (target) askDelete(target);
					}}
				>
					<Trash2 class="h-4 w-4" />
					{strings.common.delete}
				</Button>
			{:else}
				<Button
					type="button"
					variant="outline"
					loading={adding}
					disabled={!online || adding}
					onclick={() => void addPasskey()}
				>
					<Plus class="h-4 w-4" />
					{adding ? strings.profile.passkeyAdding : strings.profile.passkeyAddBtn}
				</Button>
			{/if}
		{/if}
	</div>

	{#if errorMessage}
		<p class="mt-3 text-sm text-destructive" role="alert">{errorMessage}</p>
	{/if}
	{#if needsFreshLogin}
		<div class="mt-3">
			<Button
				type="button"
				size="sm"
				variant="outline"
				loading={reauthenticating}
				onclick={() => void reauthenticate()}
			>
				{strings.profile.passkeyReauthBtn}
			</Button>
		</div>
	{/if}

	{#if !supported}
		<p class="mt-3 text-sm text-muted-foreground">{strings.profile.passkeyUnsupported}</p>
	{/if}
</Card>
<ConfirmModal
	bind:open={deleteOpen}
	title={strings.profile.passkeyDeleteTitle}
	description={strings.profile.passkeyDeleteDesc}
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	destructive
	onConfirm={confirmDelete}
	onCancel={cancelDelete}
/>
