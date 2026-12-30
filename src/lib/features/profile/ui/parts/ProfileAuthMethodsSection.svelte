<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { AUTH_PROVIDERS, type SessionUser } from '$lib/features/auth/providers';
	import type { LinkedAccount } from '$lib/shared/types';
	import ProfileProviderRow from './ProfileProviderRow.svelte';
	import ProfilePasskeySection from './ProfilePasskeySection.svelte';
	import { getProviderLinkInfo } from './profile-providers';

	interface Props {
		user: SessionUser;
		accounts: readonly LinkedAccount[];
		error: string | null;
		isLoading: boolean;
		pending: boolean;
		online: boolean;
		onLink: (providerId: string) => void;
		onUnlink: (providerId: string) => void;
	}

	let { user, accounts, error, isLoading, pending, online, onLink, onUnlink }: Props = $props();

	const passkeyUserId = $derived(typeof user?.id === 'string' ? user.id : null);
</script>

<section class="mt-8">
	<h2 class="text-xl font-bold tracking-tight">{strings.profile.authMethodsHeading}</h2>
	<p class="mt-1 text-sm text-muted-foreground">
		{strings.profile.authMethodsSubtitle}
	</p>

	{#if error}
		<p class="mt-3 text-sm text-destructive">{error}</p>
	{/if}

	{#if isLoading}
		<p class="mt-4 text-sm text-muted-foreground">{strings.profile.loadingProviders}</p>
	{/if}
	<div class="mt-4 space-y-3">
		{#if !isLoading}
			{#each AUTH_PROVIDERS as provider (provider.id)}
				{@const link = getProviderLinkInfo(accounts, provider.id)}
				<ProfileProviderRow {provider} {user} {link} {online} {pending} {onLink} {onUnlink} />
			{/each}
		{/if}
		<ProfilePasskeySection {online} userId={passkeyUserId} />
	</div>
</section>
