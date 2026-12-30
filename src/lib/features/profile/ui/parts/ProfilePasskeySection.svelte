<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { Fingerprint, Plus, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { authClient, useSession } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';

	interface PasskeyRecord {
		id: string;
		name?: string | null;
		createdAt?: string | number | Date | null;
	}

	interface Props {
		online: boolean;
	}

	let { online }: Props = $props();

	const session = useSession();

	let passkeys = $state<PasskeyRecord[]>([]);
	let loading = $state(true);
	let adding = $state(false);
	let deleting = $state(false);
	let supported = $state(true);
	let errorMessage = $state<string | null>(null);
	let needsFreshLogin = $state(false);
	let reauthenticating = $state(false);
	let deleteTarget = $state<PasskeyRecord | null>(null);
	let deleteOpen = $state(false);

	onMount(() => {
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

<div data-slot="profile-passkeys" class="mt-6 border-t border-border/60 pt-5">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="min-w-0">
			<h3 class="flex items-center gap-2 text-base font-semibold">
				<Fingerprint class="h-4 w-4 text-primary" />
				{strings.profile.passkeysHeading}
			</h3>
			<p class="mt-1 max-w-lg text-xs text-muted-foreground">
				{strings.profile.passkeysSubtitle}
			</p>
		</div>
		{#if supported}
			<Button
				type="button"
				size="sm"
				variant="outline"
				class="gap-1.5"
				loading={adding}
				disabled={!online || adding}
				onclick={() => void addPasskey()}
			>
				<Plus class="h-3.5 w-3.5" />
				{adding ? strings.profile.passkeyAdding : strings.profile.passkeyAddBtn}
			</Button>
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
					<Button
						type="button"
						size="icon"
						variant="ghost"
						class="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
						aria-label={strings.profile.passkeyDelete}
						title={strings.profile.passkeyDelete}
						disabled={!online || deleting}
						onclick={() => askDelete(passkey)}
					>
						<Trash2 class="h-4 w-4" />
					</Button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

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
