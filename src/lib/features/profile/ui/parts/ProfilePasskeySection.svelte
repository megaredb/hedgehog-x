<script lang="ts">
	import { onMount } from 'svelte';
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

	interface PasskeyRecord {
		id: string;
		credentialID?: string | null;
		name?: string | null;
		createdAt?: string | number | Date | null;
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
				deviceCredentialId = knownCredentialId
					? readPasskeyDeviceCredential(userId)
					: passkeys.length === 1
						? (passkeys[0].credentialID ?? null)
						: null;
			}
		} catch {
			errorMessage = strings.profile.passkeyAddFailed;
		} finally {
			loading = false;
		}
	}

	function passkeyName(passkey: PasskeyRecord): string {
		return passkey.name?.trim() || strings.profile.passkeyDefaultName;
	}

	function passkeyAddedAt(passkey: PasskeyRecord): string | null {
		if (!passkey.createdAt) return null;
		const date = new Date(passkey.createdAt);
		if (Number.isNaN(date.getTime())) return null;
		return strings.profile.passkeyAddedAt(
			date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
		);
	}

	async function addPasskey() {
		if (adding || !online) return;
		adding = true;
		errorMessage = null;
		needsFreshLogin = false;
		try {
			const result = await authClient.passkey.addPasskey({
				name: strings.profile.passkeyDefaultName
			});
			if (result.error) {
				const code =
					typeof result.error === 'object' && result.error && 'code' in result.error
						? String(result.error.code)
						: '';
				if (code === 'SESSION_NOT_FRESH') {
					needsFreshLogin = true;
					errorMessage = strings.profile.passkeyFreshSessionRequired;
					return;
				}
				errorMessage =
					code === 'ERROR_CEREMONY_ABORTED' || code === 'REGISTRATION_CANCELLED'
						? strings.profile.passkeyAddCancelled
						: strings.profile.passkeyAddFailed;
				return;
			}
			const added = result.data as { credentialID?: unknown } | null | undefined;
			if (typeof added?.credentialID === 'string' && added.credentialID) {
				rememberPasskeyDeviceCredential(userId, added.credentialID);
				deviceCredentialId = added.credentialID;
			}
			await loadPasskeys();
		} catch {
			errorMessage = strings.profile.passkeyAddFailed;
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
				<Fingerprint class="size-5" />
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
					{strings.profile.passkeyDelete}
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

	{#if deviceHasPasskey}
		<p class="mt-2 text-xs text-muted-foreground">{strings.profile.passkeyOnThisDevice}</p>
	{/if}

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
	{:else if loading}
		<p class="mt-3 text-sm text-muted-foreground">{strings.profile.passkeyLoading}</p>
	{:else if passkeys.length === 0}
		<p class="mt-3 text-sm text-muted-foreground">{strings.profile.passkeyEmpty}</p>
	{:else}
		<ul class="mt-3 space-y-2">
			{#each passkeys as passkey (passkey.id)}
				{@const added = passkeyAddedAt(passkey)}
				<li
					class="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5"
				>
					<span
						class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
					>
						<Fingerprint class="h-4 w-4" />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium">{passkeyName(passkey)}</span>
						{#if added}
							<span class="block text-[11px] text-muted-foreground">{added}</span>
						{/if}
					</span>
				</li>
			{/each}
		</ul>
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
