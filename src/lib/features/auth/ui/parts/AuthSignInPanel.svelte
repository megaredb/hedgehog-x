<script lang="ts">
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
	<AuthProviderList submitting={isSubmitting} onSelect={startOAuth} />
	<AuthLegalNotice />
</div>

<AuthErrorModal bind:open={errorModalOpen} message={errorMessage ?? ''} />
