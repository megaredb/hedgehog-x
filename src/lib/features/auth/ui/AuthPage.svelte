<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { authClient } from '$lib/features/client';
	import { useSession } from '$lib/features/client';
	import type { AuthProvider } from '$lib/features/auth/providers';
	import AuthHeader from './parts/AuthHeader.svelte';
	import AuthSignedInCard from './parts/AuthSignedInCard.svelte';
	import AuthProviderList from './parts/AuthProviderList.svelte';
	import AuthLegalNotice from './parts/AuthLegalNotice.svelte';
	import AuthErrorModal from './parts/AuthErrorModal.svelte';
	import { readAuthQueryError, resolveAuthReturnPath } from './parts/auth-flow';

	const session = useSession(() => page.data.ssrUser);

	let isSubmitting = $state<string | null>(null);
	let loginRedirected = $state(false);
	let errorMessage = $state<string | null>(null);
	let errorModalOpen = $state(false);

	const from = $derived(
		resolveAuthReturnPath(page.url.searchParams, resolve('/auth'), resolve('/'))
	);

	// OAuth callbacks normally return to the from target; this is a fallback for clients
	// that keep the auth page open after the session is already created.
	$effect(() => {
		if (!session.user || loginRedirected) return;
		if (from === resolve('/')) return;
		loginRedirected = true;
		window.location.assign(from);
	});

	// Handle OAuth error parameters in query string
	$effect(() => {
		if (session.user) return;
		const error = readAuthQueryError(page.url.searchParams);
		if (!error) return;
		errorMessage = error.message;
		errorModalOpen = true;
		const url = new URL(window.location.href);
		if (error.blocked) {
			url.searchParams.delete('blocked');
		} else {
			url.searchParams.delete('error');
			url.searchParams.delete('error_description');
			url.searchParams.delete('provider');
		}
		window.history.replaceState({}, '', url);
	});

	function showError(message: string) {
		errorMessage = message;
		errorModalOpen = true;
	}

	async function startOAuth(provider: AuthProvider) {
		if (isSubmitting) return;
		isSubmitting = provider.id;
		errorMessage = null;
		try {
			// Trigger social sign-in via better-auth
			const result = (await authClient.signIn.social({
				provider: provider.id,
				callbackURL: new URL(from, window.location.origin).href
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

	async function signOut() {
		await session.signOut();
		// Local state is already cleared, so the auth page is safe even offline.
		// Navigate away so a stale SSR payload cannot keep showing the account.
		await goto(resolve('/'));
	}
</script>

<svelte:head>
	<title>{pageTitle(session.user ? strings.auth.loggedInHeading : strings.auth.pageTitle)}</title>
	<meta
		name="description"
		content={session.user
			? strings.auth.loggedInSubtitle(session.user.name)
			: strings.auth.metaDescription}
	/>
</svelte:head>

<div class="flex min-h-full items-center justify-center p-6">
	<div class="w-full max-w-sm space-y-6">
		<AuthHeader signedIn={Boolean(session.user)} userName={session.user?.name ?? null} />

		{#if session.user}
			<AuthSignedInCard
				name={session.user.name}
				image={session.user.image}
				premium={Boolean(page.data.subscriptionActive)}
				onSignOut={signOut}
			/>
			<p class="text-center text-xs text-muted-foreground">
				{strings.auth.manageProvidersPrefix}
				<a href={resolve('/profile')} class="underline underline-offset-2 hover:text-foreground"
					>{strings.auth.manageProvidersLink}</a
				>.
			</p>
		{:else}
			<div class="space-y-3">
				<AuthProviderList submitting={isSubmitting} onSelect={startOAuth} />
				<AuthLegalNotice />
			</div>
		{/if}
	</div>

	<AuthErrorModal bind:open={errorModalOpen} message={errorMessage ?? ''} />
</div>
