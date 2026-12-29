<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { pageTitle, strings } from '$lib/shared/constants';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { online } from 'svelte/reactivity/window';
	import { useAccounts, useSession } from '$lib/features/client';
	import { AUTH_PROVIDERS, providerAvatar } from '$lib/features/auth/providers';
	import type { LayoutPageData } from '$lib/server/layout-page';
	import type { ProfilePageLoadData } from '$lib/server/profile-page';
	import ProfileHeader from './parts/ProfileHeader.svelte';
	import ProfileAccountCard from './parts/ProfileAccountCard.svelte';
	import ProfileActivitySection from './parts/ProfileActivitySection.svelte';
	import ProfileMomentProposalsCard from './parts/ProfileMomentProposalsCard.svelte';
	import ProfileAuthMethodsSection from './parts/ProfileAuthMethodsSection.svelte';
	import ProfileDonorPrivacySection from './parts/ProfileDonorPrivacySection.svelte';
	import ProfileDangerZone from './parts/ProfileDangerZone.svelte';
	import ProfileAvatarModal from './parts/ProfileAvatarModal.svelte';
	import ProfileDeleteModal from './parts/ProfileDeleteModal.svelte';
	import ProfileUnlinkModal from './parts/ProfileUnlinkModal.svelte';

	type PageData = ProfilePageLoadData & LayoutPageData;

	let { data }: { data: PageData } = $props();

	const session = useSession(() => data.ssrUser);
	const accounts = useAccounts();
	const isOnline = $derived(online.current ?? true);

	// Determines the last login provider matching the user avatar.
	const lastProvider = $derived.by(() => {
		const user = session.user;
		if (!user?.image) return null;
		for (const provider of AUTH_PROVIDERS) {
			if (providerAvatar(provider.id, user) === user.image) return provider;
		}
		return null;
	});

	let showInDonorsList = $derived(data.donorPrivacy?.showInDonorsList ?? true);
	let anonymousInDonorsList = $derived(data.donorPrivacy?.anonymousInDonorsList ?? false);
	let showDonationAmount = $derived(data.donorPrivacy?.showDonationAmount ?? false);
	let savingPrivacy = $state(false);
	let privacyStatus = $state<{ kind: 'success' | 'error'; text: string } | null>(null);

	async function saveDonorPrivacy(
		nextShowInList: boolean,
		nextShowAmount: boolean,
		nextAnonymous: boolean
	) {
		if (savingPrivacy || !isOnline) return;
		savingPrivacy = true;
		privacyStatus = null;
		const prevList = showInDonorsList;
		const prevAmount = showDonationAmount;
		const prevAnonymous = anonymousInDonorsList;
		showInDonorsList = nextShowInList;
		showDonationAmount = nextShowAmount;
		anonymousInDonorsList = nextAnonymous;
		try {
			const res = await fetch('/api/user/privacy', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					showInDonorsList: nextShowInList,
					showDonationAmount: nextShowAmount,
					anonymousInDonorsList: nextAnonymous
				})
			});
			if (!res.ok) {
				showInDonorsList = prevList;
				showDonationAmount = prevAmount;
				anonymousInDonorsList = prevAnonymous;
				privacyStatus = { kind: 'error', text: strings.profile.privacySaveError };
				return;
			}
			privacyStatus = { kind: 'success', text: strings.profile.privacySaved };
			// Standings depend on showInDonorsList — refresh the server-loaded places.
			void invalidateAll().catch(() => {});
		} catch {
			showInDonorsList = prevList;
			showDonationAmount = prevAmount;
			anonymousInDonorsList = prevAnonymous;
			privacyStatus = { kind: 'error', text: strings.profile.privacyNetworkError };
		} finally {
			savingPrivacy = false;
		}
	}

	// Load linked accounts upon session readiness
	let loadedForUser: string | null = null;

	$effect(() => {
		const userId = session.user?.id;
		if (userId && loadedForUser !== userId) {
			loadedForUser = userId;
			accounts.load();
		}
	});

	async function linkProvider(providerId: string) {
		const url = await accounts.link(providerId, '/profile');
		if (url) {
			window.location.href = url;
		}
	}

	async function unlinkProvider(providerId: string): Promise<string | null> {
		const ok = await accounts.unlink(providerId);
		return ok ? null : (accounts.error ?? strings.profile.unlinkErrorFallback);
	}

	async function signOut() {
		await session.signOut();
		await goto(resolve('/'));
	}

	async function saveProfile(payload: {
		name: string;
		file: File | null;
		removeAvatar: boolean;
	}): Promise<string | null> {
		const body = new FormData();
		body.set('name', payload.name);
		if (payload.file) body.set('avatar', payload.file);
		if (payload.removeAvatar) body.set('removeAvatar', 'true');
		try {
			const response = await fetch('/api/user/profile', { method: 'POST', body });
			const result = (await response.json().catch(() => ({}))) as { error?: string };
			if (!response.ok) {
				return result.error ?? strings.profile.saveErrorFallback;
			}
			await session.refetch();
			return null;
		} catch {
			return strings.profile.saveNetworkError;
		}
	}

	async function saveProfileName(name: string): Promise<string | null> {
		return saveProfile({ name, file: null, removeAvatar: false });
	}

	async function saveAvatar(payload: {
		file: File | null;
		removeAvatar: boolean;
	}): Promise<string | null> {
		return saveProfile({ name: session.user?.name ?? '', ...payload });
	}

	async function deleteAccount(): Promise<string | null> {
		const ok = await accounts.deleteAccount();
		return ok ? null : (accounts.error ?? strings.profile.deleteErrorFallback);
	}

	async function afterAccountDeleted() {
		try {
			await session.signOut();
		} catch {
			// The user and session are already deleted; still clear local state and leave.
		}
		if (navigator.onLine) window.location.href = resolve('/');
	}

	let avatarModalOpen = $state(false);
	let avatarFile = $state<File | null>(null);

	function openAvatarCrop(file: File) {
		avatarFile = file;
		avatarModalOpen = true;
	}
	let deleteModalOpen = $state(false);
	let unlinkModalOpen = $state(false);
	let unlinkProviderId = $state<string | null>(null);

	function openUnlinkModal(providerId: string) {
		unlinkProviderId = providerId;
		unlinkModalOpen = true;
	}

	function closeUnlinkModal() {
		unlinkProviderId = null;
		unlinkModalOpen = false;
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.profile.pageTitle)}</title>
	<meta name="description" content={strings.profile.metaDescription} />
</svelte:head>

<div class="layout-content py-6 md:py-10">
	<ProfileHeader signedIn={Boolean(session.user)} online={isOnline} onSignOut={signOut} />

	{#if session.isPending}
		<div class="mt-8 text-sm text-muted-foreground">{strings.profile.loadingEllipsis}</div>
	{:else if session.user}
		<ProfileAccountCard
			user={session.user}
			registeredAt={data.registeredAt}
			premium={Boolean(data.subscription?.active)}
			premiumLifetime={Boolean(data.subscription?.isLifetime)}
			lastProviderLabel={lastProvider?.label ?? null}
			editDisabled={!isOnline}
			onAvatarFile={openAvatarCrop}
			onSaveName={saveProfileName}
		/>

		{#if data.streaks && data.leaderboardStanding}
			<ProfileActivitySection
				streaks={data.streaks}
				standing={data.leaderboardStanding}
				{showInDonorsList}
				{anonymousInDonorsList}
			/>
		{/if}

		<ProfileMomentProposalsCard count={data.momentProposalsCount} />

		<ProfileAuthMethodsSection
			user={session.user}
			accounts={accounts.accounts}
			error={accounts.error}
			isLoading={accounts.isLoading}
			pending={accounts.isPending !== null}
			online={isOnline}
			onLink={linkProvider}
			onUnlink={openUnlinkModal}
		/>

		<ProfileDonorPrivacySection
			{showInDonorsList}
			{anonymousInDonorsList}
			{showDonationAmount}
			saving={savingPrivacy}
			online={isOnline}
			status={privacyStatus}
			onChange={saveDonorPrivacy}
		/>

		<ProfileDangerZone
			online={isOnline}
			pending={accounts.isPending !== null}
			onDelete={() => (deleteModalOpen = true)}
		/>

		<ProfileAvatarModal
			bind:open={avatarModalOpen}
			file={avatarFile}
			userImage={session.user.image}
			online={isOnline}
			onSave={saveAvatar}
		/>

		<ProfileDeleteModal
			bind:open={deleteModalOpen}
			onDelete={deleteAccount}
			onDeleted={afterAccountDeleted}
		/>

		<ProfileUnlinkModal
			bind:open={unlinkModalOpen}
			providerId={unlinkProviderId}
			onUnlink={unlinkProvider}
			onClose={closeUnlinkModal}
		/>
	{:else if !isOnline}
		<Card class="mt-8 gap-0 p-6 text-sm text-muted-foreground">
			{strings.profile.offlineGuestNotice}
		</Card>
	{/if}
</div>
