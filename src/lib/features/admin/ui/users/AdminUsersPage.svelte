<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { deserialize } from '$app/forms';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Search, Settings2, Users, Wallet } from '@lucide/svelte';
	import { buildPaginationHref } from '$lib/shared/ui/pagination';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import OnlineCard from '$lib/features/admin/ui/OnlineCard.svelte';
	import { untrack } from 'svelte';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import type { PresenceAdminResponse, PresenceUserState } from '$lib/shared/lib/presence';
	import type { AdminUsersActionData, AdminUsersPageData } from '$lib/server/admin-users-page';
	import {
		AdminUserAdjustModal,
		AdminUserAuthorModal,
		AdminUserDetailsModal,
		AdminUserGrantModal,
		AdminUserRoleModal,
		AdminUsersFilters,
		AdminUsersResultsCard,
		AdminUsersSubscriptionsSummary,
		buildFilterFormQuery,
		hasActiveFilters,
		onlineSignature,
		withUsersQuery,
		type AdminUserHandlers,
		type RoleValue,
		type SubscriptionFilter,
		type UserRow
	} from './users-parts';

	let { data, form }: { data: AdminUsersPageData; form: AdminUsersActionData } = $props();

	let grantUser = $state<UserRow | null>(null);
	let adjustUser = $state<UserRow | null>(null);
	let roleTarget = $state<UserRow | null>(null);
	let roleValue = $state<RoleValue>('user');
	let authorTarget = $state<UserRow | null>(null);
	let liveUsers = $state<Record<string, PresenceUserState>>(
		untrack(() => ({ ...data.onlineUsers }))
	);
	let onlineFilterKey = untrack(() => onlineSignature(data.onlineUsers));

	$effect(() => {
		liveUsers = { ...data.onlineUsers };
		onlineFilterKey = onlineSignature(data.onlineUsers);
	});

	let detailsOpen = $derived(Boolean(data.selectedUser));
	const onlineOnly = $derived(Boolean(data.filters.online));
	const filtersActive = $derived(hasActiveFilters(data.filters, data.pagination.currentPage));
	const price = $derived(data.subscriptionPrice || 7);

	const handlers: AdminUserHandlers = {
		onGrant: openGrant,
		onOpenDetails: openDetails,
		onAdjust: openAdjust,
		onRoleChange: requestRoleChange,
		onMakeAuthor: openAuthorConfirm,
		onSetProfile: setProfile,
		onSetTimecodeAccess: setTimecodeAccess,
		onNotify: (item) =>
			window.location.assign(
				resolve('/admin/notifications') + '?user=' + encodeURIComponent(item.id)
			)
	};

	function scrollToUsersResults() {
		const target = document.getElementById('users-results');
		if (!target) return;
		const reduceMotion =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		target.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
	}

	function handleFiltersSubmit(formEl: HTMLFormElement) {
		const formData = new FormData(formEl);
		const query = buildFilterFormQuery(formData, data.pagination.pageSize);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved base + query string
		void goto(resolve('/admin/users') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!formData.get('user')) scrollToUsersResults();
		});
	}

	function setSubscriptionFilter(value: SubscriptionFilter) {
		const query = withUsersQuery(window.location.search, {
			subscription: value === 'all' ? null : value,
			page: null
		});
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/admin/users') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!new URLSearchParams(query).has('user')) scrollToUsersResults();
		});
	}

	function handlePresenceSnapshot(payload: PresenceAdminResponse) {
		liveUsers = payload.users;
		if (!onlineOnly) return;
		const nextKey = onlineSignature(payload.users);
		if (nextKey === onlineFilterKey) return;
		onlineFilterKey = nextKey;
		// Someone came online or went offline: reload the SQL-filtered list so
		// the online-only page and its pagination stay accurate without a refresh.
		void preserveScroll(() => invalidateAll());
	}

	function setOnlineFilter(value: boolean) {
		const query = withUsersQuery(window.location.search, {
			online: value ? '1' : null,
			page: null
		});
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/admin/users') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!new URLSearchParams(query).has('user')) scrollToUsersResults();
		});
	}

	function goToUsersPage(nextPage: number) {
		const keepUser = new URLSearchParams(window.location.search).has('user');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route with pagination query
		void goto(buildPaginationHref(resolve('/admin/users'), window.location.href, nextPage), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!keepUser) scrollToUsersResults();
		});
	}

	function openGrant(item: UserRow) {
		if (detailsOpen) closeDetails();
		grantUser = item;
	}

	function openAdjust(item: UserRow) {
		if (detailsOpen) closeDetails();
		adjustUser = item;
	}

	function openDetails(userId: string) {
		const query = withUsersQuery(window.location.search, { user: userId });
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/admin/users') + '?' + query, {
			noScroll: true,
			keepFocus: true
		});
	}

	function closeDetails() {
		detailsOpen = false;
		const query = withUsersQuery(window.location.search, { user: null });
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(query ? resolve('/admin/users') + '?' + query : resolve('/admin/users'), {
			noScroll: true,
			keepFocus: true
		});
	}

	async function setProfile(item: UserRow, type: 'developer' | 'translator', remove: boolean) {
		try {
			const body = new FormData();
			body.set('userId', item.id);
			body.set('remove', String(remove));
			const response = await fetch(type === 'developer' ? '?/markDeveloper' : '?/markTranslator', {
				method: 'POST',
				body
			});
			const result = deserialize(await response.text());
			if (!response.ok || result.type !== 'success') {
				const err =
					result.type === 'failure'
						? (result.data as { error?: string } | undefined)?.error
						: undefined;
				adminToast.error(err ?? 'Не удалось обновить профиль пользователя');
				return;
			}
			await invalidateAll();
		} catch {
			adminToast.error('Не удалось обновить профиль пользователя');
		}
	}

	async function setTimecodeAccess(item: UserRow, access: 'default' | 'whitelist' | 'blacklist') {
		try {
			const body = new FormData();
			body.set('userId', item.id);
			body.set('timecodeAccess', access);
			const response = await fetch('?/setTimecodeAccess', { method: 'POST', body });
			const result = deserialize(await response.text());
			if (!response.ok || result.type !== 'success') {
				const err =
					result.type === 'failure'
						? (result.data as { error?: string } | undefined)?.error
						: undefined;
				adminToast.error(err ?? 'Не удалось обновить доступ к таймкодам');
				return;
			}
			await invalidateAll();
		} catch {
			adminToast.error('Не удалось обновить доступ к таймкодам');
		}
	}

	function openAuthorConfirm(item: UserRow) {
		authorTarget = item;
	}

	function requestRoleChange(item: UserRow, role: RoleValue) {
		if (role === item.role) return;
		roleTarget = item;
		roleValue = role;
	}
</script>

<svelte:head><title>{adminTitle(adminStrings.usersTitle)}</title></svelte:head>

<div class="space-y-6">
	<PageHeader title={adminStrings.usersTitle}>
		<Button href={resolve('/admin/subscriptions')} variant="outline" size="sm" class="gap-1">
			<Wallet class="h-3.5 w-3.5" />
			{adminStrings.usersTariffsBtn}
		</Button>
		<Button href={resolve('/admin/users/integrations')} variant="outline" size="sm" class="gap-1">
			<Settings2 class="h-3.5 w-3.5" />
			{adminStrings.configureSourcesBtn}
		</Button>
		<Button
			variant="default"
			size="sm"
			class="gap-1"
			onclick={() => document.getElementById('user-search')?.focus()}
		>
			<Search class="h-3.5 w-3.5" />
			{adminStrings.usersFindAndGrantBtn}
		</Button>
		<Badge variant="outline" class="gap-1 self-center font-mono text-[11px]">
			<Users class="h-3 w-3" />
			{data.filteredTotalCount} / {data.totalUsers}
		</Badge>
	</PageHeader>

	<div class={filtersActive ? 'hidden' : ''}>
		<OnlineCard initial={data.online} onUpdate={handlePresenceSnapshot} />
	</div>

	{#if !filtersActive}
		<AdminUsersSubscriptionsSummary
			counts={data.subscriptionCounts}
			config={data.subscriptionConfig}
		/>
	{/if}

	<AdminUsersFilters
		filters={data.filters}
		providers={data.providers}
		selectedUserId={data.selectedUser?.id ?? null}
		counts={data.subscriptionCounts}
		baseCount={data.baseCount}
		onSubmit={handleFiltersSubmit}
		onSubscriptionFilter={setSubscriptionFilter}
		onOnlineFilter={setOnlineFilter}
	/>

	<AdminUsersResultsCard
		users={data.users}
		{liveUsers}
		currentUserId={data.currentUserId}
		currentUserRole={data.currentUserRole}
		pagination={data.pagination}
		{handlers}
		onPageChange={goToUsersPage}
	/>
</div>

<AdminUserDetailsModal
	bind:open={detailsOpen}
	user={data.selectedUser}
	events={data.selectedEvents}
	donations={data.selectedDonations}
	onClose={closeDetails}
	onGrant={openGrant}
	onAdjust={openAdjust}
/>

{#if grantUser}
	<AdminUserGrantModal
		user={grantUser}
		{price}
		formError={form?.error ?? null}
		onClose={() => (grantUser = null)}
	/>
{/if}

{#if adjustUser}
	<AdminUserAdjustModal user={adjustUser} onClose={() => (adjustUser = null)} />
{/if}

{#if roleTarget}
	<AdminUserRoleModal
		target={roleTarget}
		role={roleValue}
		formError={form?.error ?? null}
		onClose={() => (roleTarget = null)}
	/>
{/if}

{#if authorTarget}
	<AdminUserAuthorModal
		target={authorTarget}
		authorUser={data.authorUser}
		onClose={() => (authorTarget = null)}
	/>
{/if}
