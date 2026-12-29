<script lang="ts">
	import { Fingerprint } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { authClient } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';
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

	function showError(message: string) {
		errorMessage = message;
		errorModalOpen = true;
	}

	async function startPasskey() {
		if (isSubmitting) return;
		isSubmitting = 'passkey';
		errorMessage = null;
		try {
			const result = await authClient.signIn.passkey({ autoFill: false });
			if (result.error) {
				const code =
					typeof result.error === 'object' && result.error && 'code' in result.error
						? String(result.error.code)
						: '';
				showError(
					code === 'AUTH_CANCELLED'
						? strings.auth.passkeySignInCancelled
						: strings.auth.passkeySignInFailed
				);
				isSubmitting = null;
				return;
			}
			window.location.assign(new URL(returnTo || '/', window.location.origin).href);
		} catch {
			showError(strings.auth.passkeySignInFailed);
			isSubmitting = null;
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
		loading={isSubmitting === 'passkey'}
		disabled={Boolean(isSubmitting)}
	>
		<Fingerprint class="h-4 w-4" />
		{strings.auth.passkeySignIn}
	</Button>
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
