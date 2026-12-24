<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { deserialize, enhance } from '$app/forms';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { PaginationBar, buildPaginationHref } from '$lib/shared/ui/pagination';
	import OnlineCard from '$lib/features/admin/ui/OnlineCard.svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import * as DropdownMenu from '$lib/shared/ui/dropdown-menu';
	import { DiscordIcon } from '$lib/shared/ui/brand-icons';
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import {
		Ban,
		Bell,
		CalendarDays,
		Code,
		Crown,
		ExternalLink,
		Gift,
		Headphones,
		History,
		Infinity as InfinityIcon,
		Languages,
		MoreHorizontal,
		RefreshCw,
		Search,
		Settings2,
		ShieldBan,
		ShieldCheck,
		SlidersHorizontal,
		Trash2,
		Users,
		Wallet
	} from '@lucide/svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { untrack } from 'svelte';
	import { computeManualExpiry, daysFromAmount, pluralDays } from '$lib/entities/subscription';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { formatMoscowDateLong, formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
	import type {
		PresenceAdminResponse,
		PresenceTrackKind,
		PresenceUserState
	} from '$lib/shared/lib/presence';
	import type { AdminUsersActionData, AdminUsersPageData } from '$lib/server/admin-users-page';

	let { data, form }: { data: AdminUsersPageData; form: AdminUsersActionData } = $props();

	type UserRow = (typeof data.users)[number];
	type SubscriptionFilter = 'all' | 'active' | 'expiring' | 'lifetime' | 'none' | 'blocked';

	let grantOpen = $state(false);
	let grantUser = $state<UserRow | null>(null);
	let grantMode = $state<'days' | 'amount' | 'lifetime'>('days');
	let grantDays = $state(30);
	let grantAmount = $state(1000);
	let grantNote = $state('');
	let grantIdempotencyKey = $state('');
	let grantSubmitting = $state(false);
	let adjustOpen = $state(false);
	let adjustUser = $state<UserRow | null>(null);
	let adjustSubMode = $state<'delta_days' | 'exact_date' | 'clear'>('delta_days');
	let adjustDeltaDays = $state(-30);
	let adjustExactDate = $state('');
	let adjustSubNote = $state('');
	let adjustSubSubmitting = $state(false);
	let adjustDeltaRub = $state(-500);
	let adjustDonationNote = $state('');
	let adjustDonationSubmitting = $state(false);
	let detailsOpen = $derived(Boolean(data.selectedUser));
	const subscriptionFilter = $derived((data.filters.subscription as SubscriptionFilter) ?? 'all');
	const onlineOnly = $derived(Boolean(data.filters.online));
	let roleDrafts = $state<Record<string, string>>({});
	let roleModalOpen = $state(false);
	let roleTarget = $state<UserRow | null>(null);
	let roleValue = $state<'admin' | 'user'>('user');
	let authorTarget = $state<UserRow | null>(null);
	let authorModalOpen = $state(false);
	let authorSubmitting = $state(false);
	let roleSubmitting = $state(false);
	let liveUsers = $state<Record<string, PresenceUserState>>(
		untrack(() => ({ ...data.onlineUsers }))
	);
	let onlineFilterKey = untrack(() => onlineSignature(data.onlineUsers));

	$effect(() => {
		liveUsers = { ...data.onlineUsers };
		onlineFilterKey = onlineSignature(data.onlineUsers);
	});

	const roleLabels: Record<string, string> = {
		all: adminStrings.usersRoleAll,
		user: adminStrings.usersRoleUsers,
		admin: adminStrings.usersRoleAdmins,
		author: adminStrings.usersRoleAuthor
	};

	const providerLabels: Record<string, string> = {
		'telegram-oidc': 'Telegram',
		discord: 'Discord'
	};

	const sortLabels: Record<string, string> = {
		newest: adminStrings.usersSortNewest,
		oldest: adminStrings.usersSortOldest,
		name: adminStrings.usersSortName,
		role: adminStrings.usersSortRole
	};

	const providerOptions = $derived([
		{ value: 'all', label: adminStrings.analyticsSourceAll },
		...data.providers.map((provider) => ({
			value: provider,
			label: providerLabels[provider] ?? provider
		}))
	]);
	const useProviderTabs = $derived(providerOptions.length < 3);

	const filteredUsers = $derived(data.users);
	const filtersActive = $derived(
		Boolean(
			data.filters.q ||
			data.filters.role !== 'all' ||
			data.filters.provider !== 'all' ||
			data.filters.subscription !== 'all' ||
			data.filters.online ||
			data.pagination.currentPage > 1
		)
	);

	const filterTabs = $derived<Array<{ value: SubscriptionFilter; label: string; count: number }>>([
		{ value: 'all', label: adminStrings.usersFilterAll, count: data.baseCount },
		{
			value: 'active',
			label: adminStrings.usersFilterActive,
			count: data.subscriptionCounts.active
		},
		{
			value: 'expiring',
			label: adminStrings.usersFilterExpiring,
			count: data.subscriptionCounts.expiring
		},
		{
			value: 'lifetime',
			label: adminStrings.usersFilterLifetime,
			count: data.subscriptionCounts.lifetime
		},
		{
			value: 'none',
			label: adminStrings.usersFilterNone,
			count: Math.max(0, data.baseCount - data.subscriptionCounts.active)
		},
		{
			value: 'blocked',
			label: adminStrings.usersFilterBlocked,
			count: data.subscriptionCounts.blocked
		}
	]);

	const price = $derived(data.subscriptionPrice || 7);
	const grantDaysValue = $derived(
		grantMode === 'amount' ? daysFromAmount(grantAmount, price) : Math.max(0, Math.floor(grantDays))
	);
	const grantCurrentDate = $derived(
		grantUser?.subscription?.expiresAt ? new Date(grantUser.subscription.expiresAt) : null
	);
	const grantNewDate = $derived(
		grantMode === 'lifetime'
			? null
			: computeManualExpiry(grantCurrentDate, grantDaysValue, new Date())
	);
	const grantBlocked = $derived(Boolean(grantUser?.subscription?.blocked));

	function formatMoney(value: number): string {
		return Number(value || 0).toLocaleString('ru-RU');
	}
	const formatDate = formatMoscowDateLong;
	const formatDateTime = formatMoscowDateTime;

	function submitFilters(event: Event) {
		const target = event.currentTarget as HTMLInputElement | HTMLSelectElement;
		target.form?.requestSubmit();
	}

	function scrollToUsersResults() {
		const target = document.getElementById('users-results');
		if (!target) return;
		const reduceMotion =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		target.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
	}

	function handleFiltersSubmit(event: SubmitEvent) {
		event.preventDefault();
		const formEl = event.currentTarget as HTMLFormElement;
		const params = new SvelteURLSearchParams();
		for (const [key, value] of new FormData(formEl).entries()) {
			if (typeof value === 'string' && value && key !== 'page') {
				params.set(key, value);
			}
		}
		if (data.pagination.pageSize !== 25) {
			params.set('pageSize', String(data.pagination.pageSize));
		}
		const query = params.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved base + query string
		void goto(resolve('/admin/users') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!params.has('user')) scrollToUsersResults();
		});
	}

	function setSubscriptionFilter(value: SubscriptionFilter) {
		const params = new SvelteURLSearchParams(window.location.search);
		if (value === 'all') params.delete('subscription');
		else params.set('subscription', value);
		params.delete('page');
		const query = params.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/admin/users') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!params.has('user')) scrollToUsersResults();
		});
	}

	function onlineSignature(users: Record<string, PresenceUserState>): string {
		return Object.keys(users).sort().join('|');
	}

	function presenceFor(item: UserRow): PresenceUserState | null {
		return liveUsers[item.id] ?? null;
	}

	function presenceKindLabel(kind: PresenceTrackKind): string {
		if (kind === 'broadcast') return adminStrings.presenceKindBroadcast;
		if (kind === 'clip') return adminStrings.presenceKindClip;
		return adminStrings.presenceKindChapter;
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
		const params = new SvelteURLSearchParams(window.location.search);
		if (value) params.set('online', '1');
		else params.delete('online');
		params.delete('page');
		const query = params.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/admin/users') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		}).then(() => {
			if (!params.has('user')) scrollToUsersResults();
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

	function identityFor(item: { identityId: string }): string {
		return item.identityId;
	}

	function openGrant(item: UserRow) {
		if (detailsOpen) closeDetails();
		grantUser = item;
		grantMode = 'days';
		grantDays = 30;
		grantAmount = 1000;
		grantNote = '';
		grantIdempotencyKey = crypto.randomUUID();
		grantOpen = true;
	}

	function openGrantForSelected() {
		if (data.selectedUser) openGrant(data.selectedUser);
	}

	function openAdjust(item: UserRow) {
		if (detailsOpen) closeDetails();
		adjustUser = item;
		adjustSubMode = item.subscription?.isLifetime ? 'exact_date' : 'delta_days';
		adjustDeltaDays = -30;
		adjustExactDate = item.subscription?.expiresAt
			? new Date(item.subscription.expiresAt).toISOString().slice(0, 10)
			: new Date().toISOString().slice(0, 10);
		adjustSubNote = '';
		adjustDeltaRub = -500;
		adjustDonationNote = '';
		adjustOpen = true;
	}

	function openAdjustForSelected() {
		if (data.selectedUser) openAdjust(data.selectedUser);
	}

	function openDetails(userId: string) {
		const params = new SvelteURLSearchParams(window.location.search);
		params.set('user', userId);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(`${resolve('/admin/users')}?${params.toString()}`, {
			noScroll: true,
			keepFocus: true
		});
	}

	function closeDetails() {
		detailsOpen = false;
		const params = new SvelteURLSearchParams(window.location.search);
		params.delete('user');
		const query = params.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(query ? `${resolve('/admin/users')}?${query}` : resolve('/admin/users'), {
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
		authorModalOpen = true;
	}

	function requestRoleChange(item: UserRow, role: 'admin' | 'user') {
		if (role === item.role) {
			delete roleDrafts[item.id];
			return;
		}
		roleDrafts[item.id] = role;
		roleTarget = item;
		roleValue = role;
		roleModalOpen = true;
	}

	function cancelRoleChange() {
		if (roleTarget) delete roleDrafts[roleTarget.id];
		roleTarget = null;
		roleModalOpen = false;
	}

	function statusLabel(item: UserRow): string {
		const summary = item.subscription;
		if (!summary) return adminStrings.usersStatusNone;
		if (summary.blocked) return adminStrings.usersStatusBlocked;
		if (summary.revoked) return adminStrings.usersStatusRevoked;
		if (summary.isLifetime) return adminStrings.usersStatusLifetime;
		if (summary.active) {
			if (summary.daysLeft != null && summary.daysLeft > 0 && summary.daysLeft <= 7)
				return adminStrings.usersStatusExpiring;
			return adminStrings.usersStatusActive;
		}
		return adminStrings.usersStatusNone;
	}

	function statusClass(item: UserRow): string {
		const summary = item.subscription;
		if (summary?.blocked) return 'border-destructive/30 bg-destructive/10 text-destructive';
		if (summary?.revoked)
			return 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300';
		if (summary?.isLifetime)
			return 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300';
		if (summary?.active && summary.daysLeft != null && summary.daysLeft <= 7)
			return 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300';
		if (summary?.active)
			return 'border-success-500/30 bg-success-500/10 text-success-700 dark:text-success-300';
		return 'border-border bg-muted text-muted-foreground';
	}

	function currentSubscriptionLabel(item: UserRow): string {
		const summary = item.subscription;
		if (!summary) return adminStrings.usersNoData;
		if (summary.blocked) return adminStrings.usersStatusBlocked;
		if (summary.revoked)
			return summary.revokedDaysLeft != null
				? adminStrings.usersRevokedRemainingPrefix +
						summary.revokedDaysLeft +
						' ' +
						pluralDays(summary.revokedDaysLeft)
				: adminStrings.usersStatusRevoked;
		if (summary.isLifetime) return adminStrings.usersStatusLifetime;
		const sources = [
			summary.telegramActive ? 'Telegram' : null,
			summary.discordActive ? 'Discord' : null
		].filter((source): source is string => Boolean(source));
		if (summary.expiresAt) {
			return (
				adminStrings.usersUntilPrefix +
				formatDate(summary.expiresAt) +
				(sources.length ? ' + ' + sources.join(' + ') : '')
			);
		}
		if (sources.length) return adminStrings.usersActiveViaPrefix + sources.join(' + ');
		return adminStrings.usersNoActiveSub;
	}

	function expiryLabel(item: UserRow): string {
		const summary = item.subscription;
		if (!summary) return adminStrings.usersNotGranted;
		if (summary.blocked) return adminStrings.usersBlockedByAdmin;
		if (summary.revoked)
			return summary.revokedDaysLeft != null
				? adminStrings.usersRevokedRemainingPrefix +
						summary.revokedDaysLeft +
						' ' +
						pluralDays(summary.revokedDaysLeft)
				: adminStrings.usersStatusRevoked;
		if (summary.isLifetime) return adminStrings.usersUnlimited;
		if (summary.expiresAt) {
			const days = summary.daysLeft;
			return days != null
				? adminStrings.usersUntilPrefix +
						formatDate(summary.expiresAt) +
						' · ' +
						days +
						' ' +
						pluralDays(days)
				: adminStrings.usersUntilPrefix + formatDate(summary.expiresAt);
		}
		if (summary.boostyActive) return adminStrings.usersBoostyActive;
		return adminStrings.usersNotGranted;
	}

	function eventLabel(event: (typeof data.selectedEvents)[number]): string {
		switch (event.type) {
			case 'grant':
				return event.afterLifetime
					? adminStrings.usersEventLifetimeGranted
					: adminStrings.usersEventDaysGrantedPrefix +
							(event.days ?? 0) +
							' ' +
							pluralDays(event.days ?? 0);
			case 'donation':
				return (
					adminStrings.usersEventDonation +
					(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
				);
			case 'revoke':
				return adminStrings.usersEventRevoke;
			case 'restore':
				return adminStrings.usersEventRestore;
			case 'set_expiry':
				return adminStrings.usersEventSetExpiry;
			case 'adjust': {
				const d = event.days ?? 0;
				return `${adminStrings.usersEventAdjustSubPrefix}${d > 0 ? '+' : ''}${d} ${pluralDays(Math.abs(d))})`;
			}
			case 'donation_adjust': {
				const amt = event.amountRub ?? 0;
				return `${adminStrings.usersEventAdjustDonationPrefix}${amt > 0 ? '+' : ''}${amt.toLocaleString('ru-RU')} ₽)`;
			}
			case 'block':
				return adminStrings.usersEventBlock;
			case 'unblock':
				return adminStrings.usersEventUnblock;
			case 'source_activate':
				return event.source === 'telegram'
					? adminStrings.usersEventTgVerified
					: adminStrings.usersEventDiscordVerified;
			case 'source_deactivate':
				return event.source === 'telegram'
					? adminStrings.usersEventTgRemoved
					: adminStrings.usersEventDiscordRemoved;
			case 'price_recalc':
				return adminStrings.usersEventPriceRecalc;
			default:
				return event.type;
		}
	}

	function eventMeta(event: (typeof data.selectedEvents)[number]): string {
		if (event.amountRub) {
			const parts = [formatMoney(event.amountRub) + ' ₽'];
			if (event.pricePerDay != null)
				parts.push(event.pricePerDay + adminStrings.analyticsPerDayUnit);
			if (event.days != null) parts.push(event.days + ' ' + pluralDays(event.days));
			return parts.join(' · ');
		}
		if (event.note) return event.note;
		if (event.source === 'manual') return adminStrings.usersEventManual;
		return event.source;
	}
</script>

<svelte:head><title>{adminTitle(adminStrings.usersTitle)}</title></svelte:head>

<div class="space-y-6">
	<header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{adminStrings.usersTitle}</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				{adminStrings.usersSubtitlePrefix}{data.filteredTotalCount}{adminStrings.usersSubtitleMiddle}{data.totalUsers}.
			</p>
		</div>
		<div class="flex flex-wrap gap-2 self-start">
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
		</div>
	</header>

	<div class={filtersActive ? 'hidden' : ''}>
		<OnlineCard initial={data.online} onUpdate={handlePresenceSnapshot} />
	</div>

	{#if !filtersActive}
		<Card
			class="border-success-500/20 bg-linear-to-br from-success-500/5 via-background to-warning-500/5"
		>
			<CardContent class="py-3">
				<div class="flex w-full flex-wrap items-center justify-between gap-3">
					<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
						<div class="flex items-center gap-2 text-sm font-semibold">
							<Gift class="h-4 w-4 text-success-500" />
							{adminStrings.usersSubscriptionsTitle}
						</div>
						<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
							<span class="h-1.5 w-1.5 rounded-full bg-success-500"></span>
							<strong class="text-foreground">{data.subscriptionCounts.active}</strong>
							{pluralRu(data.subscriptionCounts.active, ...adminStrings.usersActiveCountForms)}
						</span>
						<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
							<span class="h-1.5 w-1.5 rounded-full bg-orange-500"></span>
							<strong class="text-foreground">{data.subscriptionCounts.boosty}</strong
							>{adminStrings.usersViaBoostySuffix}
						</span>
						<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
							<span class="h-1.5 w-1.5 rounded-full bg-warning-500"></span>
							<strong class="text-foreground">{data.subscriptionCounts.expiring}</strong>
							{pluralRu(data.subscriptionCounts.expiring, ...adminStrings.usersExpiringCountForms)}
						</span>
						<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
							<span class="h-1.5 w-1.5 rounded-full bg-yellow-500"></span>
							<strong class="text-foreground">{data.subscriptionCounts.lifetime}</strong>
							{pluralRu(data.subscriptionCounts.lifetime, ...adminStrings.usersLifetimeCountForms)}
						</span>
					</div>
					<div class="flex flex-wrap items-center gap-2 text-xs">
						<span class="text-muted-foreground">{adminStrings.usersSourcesLabel}</span>
						<span
							class={data.subscriptionConfig.telegramConfigured
								? 'text-success-600 dark:text-success-400'
								: 'text-muted-foreground'}
						>
							Telegram
						</span>
						<span
							class={data.subscriptionConfig.discordConfigured
								? 'text-success-600 dark:text-success-400'
								: 'text-muted-foreground'}
						>
							Discord
						</span>
						<Button
							href={resolve('/admin/users/integrations')}
							variant="link"
							size="sm"
							class="h-auto px-1 text-xs"
						>
							{adminStrings.usersConfigureLink}
						</Button>
					</div>
				</div>
			</CardContent>
		</Card>
	{/if}

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="flex items-center gap-2 text-base">
				<Search class="h-4 w-4 text-primary" />
				{adminStrings.usersSearchFiltersTitle}
			</CardTitle>
		</CardHeader>
		<CardContent class="space-y-3">
			<form
				method="GET"
				onsubmit={handleFiltersSubmit}
				class="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_150px_170px_180px_auto_auto]"
			>
				<input type="hidden" name="subscription" value={subscriptionFilter} />
				{#if onlineOnly}
					<input type="hidden" name="online" value="1" />
				{/if}
				{#if data.selectedUser}
					<input type="hidden" name="user" value={data.selectedUser.id} />
				{/if}
				<div class="relative">
					<Search
						class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground"
					/>
					<Input
						id="user-search"
						name="q"
						value={data.filters.q}
						placeholder={adminStrings.usersSearchPlaceholder}
						aria-label={adminStrings.usersSearchAria}
						class="pl-8 text-sm"
					/>
				</div>

				<select
					name="role"
					value={data.filters.role}
					aria-label={adminStrings.usersRoleFilterAria}
					class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
					onchange={submitFilters}
				>
					{#each Object.entries(roleLabels) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>

				{#if useProviderTabs}
					<div
						class="flex items-center gap-1 rounded-md border border-input bg-muted/40 p-0.5"
						role="radiogroup"
						aria-label={adminStrings.usersProviderFilterAria}
					>
						{#each providerOptions as option (option.value)}
							<label
								class="cursor-pointer rounded px-2 py-1 text-xs font-medium text-muted-foreground transition has-checked:bg-background has-checked:text-foreground has-checked:shadow-xs"
							>
								<input
									type="radio"
									name="provider"
									value={option.value}
									checked={data.filters.provider === option.value}
									class="sr-only"
									onchange={submitFilters}
								/>
								{option.label}
							</label>
						{/each}
					</div>
				{:else}
					<select
						name="provider"
						value={data.filters.provider}
						aria-label={adminStrings.usersProviderFilterSelectAria}
						class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
						onchange={submitFilters}
					>
						{#each providerOptions as option (option.value)}
							<option value={option.value}>{option.label}</option>
						{/each}
					</select>
				{/if}

				<select
					name="sort"
					value={data.filters.sort}
					aria-label={adminStrings.usersSortAria}
					class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
					onchange={submitFilters}
				>
					{#each Object.entries(sortLabels) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>

				<Button type="submit" size="sm">{adminStrings.usersFindBtn}</Button>
				<Button href={resolve('/admin/users')} variant="ghost" size="sm"
					>{adminStrings.usersResetBtn}</Button
				>
			</form>

			<div class="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2">
				<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
					>{adminStrings.usersSubFilterLabel}</span
				>
				{#each filterTabs as tab (tab.value)}
					<button
						type="button"
						class="rounded-md px-2 py-1 text-xs font-medium transition {subscriptionFilter ===
						tab.value
							? 'bg-foreground text-background'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
						onclick={() => setSubscriptionFilter(tab.value)}
					>
						{tab.label}
					</button>
				{/each}
				<div class="ml-auto flex items-center gap-2">
					<span class="text-xs font-medium text-muted-foreground"
						>{adminStrings.usersOnlineOnly}</span
					>
					<Switch
						checked={onlineOnly}
						onCheckedChange={(checked) => setOnlineFilter(checked)}
						aria-label={adminStrings.usersOnlineOnlyAria}
					/>
				</div>
			</div>
		</CardContent>
	</Card>

	<Card id="users-results" class="scroll-mt-24 border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="text-base">{adminStrings.usersTitle} ({data.filteredTotalCount})</CardTitle>
		</CardHeader>
		<CardContent class="space-y-2">
			{#if filteredUsers.length === 0}
				<div class="py-10 text-center text-sm text-muted-foreground">
					{adminStrings.usersEmptyFiltered}
				</div>
			{:else}
				{#each filteredUsers as item (item.id)}
					{@const presence = presenceFor(item)}
					<div class="space-y-3 rounded-lg border border-border/70 p-3">
						<div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
							<div class="flex min-w-0 items-start gap-3">
								<UserAvatar
									src={resolveUserAvatarSrc(item)}
									name={item.name}
									premium={Boolean(item.subscription?.active)}
									size={40}
									decorative
								/>
								<div class="min-w-0">
									<p class="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
										{item.name}
										{#if item.id === data.currentUserId}<span
												class="text-xs font-normal text-muted-foreground"
												>{adminStrings.usersSelfBadge}</span
											>{/if}
										{#if item.role === 'admin'}
											<span
												class="rounded-full border border-violet-500/20 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300"
												>{adminStrings.usersAdminBadge}</span
											>
										{:else if item.role === 'author'}
											<span
												class="rounded-full border border-info-500/20 bg-info-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-info-700 dark:text-info-300"
												>{adminStrings.usersRoleAuthor}</span
											>
										{/if}
										<span
											class="rounded-full border px-1.5 py-0.5 text-[10px] font-semibold {statusClass(
												item
											)}">{statusLabel(item)}</span
										>
										{#if presence}
											<span
												class="inline-flex items-center gap-1 rounded-full border border-success-500/25 bg-success-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-success-700 dark:text-success-300"
											>
												<span class="h-1.5 w-1.5 rounded-full bg-success-500"></span>
												{adminStrings.usersOnlineBadge}
											</span>
										{/if}
									</p>
									<p class="truncate text-xs text-muted-foreground">
										{identityFor(item)}
										{#if item.providers.length}
											{adminStrings.usersLoginPrefix}{item.providers
												.map((provider) => providerLabels[provider] ?? provider)
												.join(', ')}
										{/if}
									</p>
									<p class="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
										<CalendarDays class="h-3 w-3 shrink-0" />
										<span>{adminStrings.usersRegisteredPrefix}{formatDate(item.createdAt)}</span>
									</p>
									{#if presence}
										<p
											class="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] {presence.listening
												? 'text-success-700 dark:text-success-300'
												: 'text-muted-foreground'}"
										>
											<Headphones class="h-3 w-3 shrink-0" />
											{#if presence.track}
												<span>
													{presence.listening
														? adminStrings.usersListeningPrefix
														: adminStrings.usersPausedPrefix}<strong class="font-medium"
														>{presence.track.title}</strong
													>
												</span>
												<span class="text-muted-foreground">
													· {presenceKindLabel(presence.track.kind)}</span
												>
											{:else}
												<span>{adminStrings.usersOnlineIdle}</span>
											{/if}
										</p>
									{/if}
									{#if item.role !== 'author'}
										<p
											class="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground"
										>
											<Wallet class="h-3 w-3" />
											{#if item.donations.totalRub > 0}
												{adminStrings.usersRevenuePrefix}<strong class="text-foreground"
													>{formatMoney(item.donations.totalRub)} ₽</strong
												>
												{#if item.donations.lastDonationAt}{adminStrings.usersLastDonationPrefix}{formatDateTime(
														item.donations.lastDonationAt
													)}{/if}
											{:else}
												{adminStrings.usersNoDonations}
											{/if}
										</p>
									{/if}
								</div>
							</div>

							{#if item.role === 'author'}
								<div class="flex flex-wrap items-center gap-2">
									<Badge variant="secondary">{adminStrings.usersRoleAuthor}</Badge>
									<form method="POST" action="?/authorStats" use:enhance>
										<input type="hidden" name="userId" value={item.id} />
										<Button type="submit" variant="outline" size="sm">
											{item.includeInStats
												? adminStrings.usersExcludeFromStats
												: adminStrings.usersIncludeInStats}
										</Button>
									</form>
								</div>
							{/if}
						</div>

						{#if item.role !== 'author'}
							<div
								class="flex flex-col gap-2 border-t border-border/50 pt-2 sm:flex-row sm:items-center sm:justify-between"
							>
								<div class="flex flex-wrap items-center gap-1.5">
									{#if item.subscription?.telegramActive}
										<span
											class="inline-flex items-center gap-1 rounded border border-info-500/25 bg-info-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-info-700 dark:text-info-300"
											><TelegramIcon class="h-3 w-3" decorative />Boosty · Telegram</span
										>
									{/if}
									{#if item.subscription?.discordActive}
										<span
											class="inline-flex items-center gap-1 rounded border border-violet-500/25 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300"
											><DiscordIcon class="h-3 w-3" decorative />Boosty · Discord</span
										>
									{/if}
									{#if item.subscription?.isLifetime}
										<span
											class="inline-flex items-center gap-1 rounded border border-warning-500/25 bg-warning-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-warning-700 dark:text-warning-300"
											><InfinityIcon class="h-3 w-3" />{adminStrings.usersStatusLifetime}</span
										>
									{:else if item.subscription?.expiresAt}
										<span
											class="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
											><Gift class="h-3 w-3" />{adminStrings.usersManualBadge}</span
										>
									{/if}
									{#if !item.subscription?.telegramActive && !item.subscription?.discordActive && !item.subscription?.active}
										<span class="text-[11px] text-muted-foreground"
											>{adminStrings.usersNoSources}</span
										>
									{/if}
									<span class="text-[11px] text-muted-foreground">{expiryLabel(item)}</span>
									{#if item.timecodeAccess === 'whitelist'}
										<span
											class="inline-flex items-center gap-1 rounded border border-success-500/25 bg-success-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-success-700 dark:text-success-300"
											>Таймкоды: WL</span
										>
									{:else if item.timecodeAccess === 'blacklist'}
										<span
											class="inline-flex items-center gap-1 rounded border border-destructive/25 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive"
											>Таймкоды: ЧС</span
										>
									{/if}
								</div>
								<div class="flex flex-wrap gap-1.5">
									<Button
										type="button"
										size="sm"
										variant={item.subscription?.active ? 'outline' : 'default'}
										class="gap-1"
										onclick={() => openGrant(item)}
									>
										<Gift class="h-3.5 w-3.5" />
										{item.subscription?.active
											? adminStrings.usersExtendBtn
											: adminStrings.usersGrantBtn}
									</Button>
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="gap-1"
										onclick={() => openDetails(item.id)}
									>
										<ExternalLink class="h-3.5 w-3.5" />
										{adminStrings.usersOpenBtn}
									</Button>
									<DropdownMenu.Root>
										<DropdownMenu.Trigger
											class="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
											aria-label={adminStrings.usersMoreActionsAria}
										>
											<MoreHorizontal class="h-4 w-4" />
										</DropdownMenu.Trigger>
										<DropdownMenu.Content align="end" class="w-56">
											<DropdownMenu.Item onSelect={() => openAdjust(item)}>
												<SlidersHorizontal class="h-4 w-4" />
												{adminStrings.usersAdjustBalanceExpiry}
											</DropdownMenu.Item>
											<DropdownMenu.Item
												onSelect={() =>
													window.location.assign(
														resolve('/admin/notifications') + '?user=' + encodeURIComponent(item.id)
													)}
											>
												<Bell class="h-4 w-4" />
												Отправить уведомление
											</DropdownMenu.Item>
											<DropdownMenu.Separator />
											<DropdownMenu.Item
												onSelect={() =>
													requestRoleChange(item, item.role === 'admin' ? 'user' : 'admin')}
											>
												<Users class="h-4 w-4" />
												{item.role === 'admin'
													? adminStrings.usersMakeUser
													: adminStrings.usersMakeAdmin}
											</DropdownMenu.Item>
											{#if data.currentUserRole === 'admin' || data.currentUserRole === 'author'}
												<DropdownMenu.Item onSelect={() => openAuthorConfirm(item)}>
													<Crown class="h-4 w-4" />
													{adminStrings.usersMakeAuthor}
												</DropdownMenu.Item>
											{/if}
											<DropdownMenu.Separator />
											<DropdownMenu.Item
												onSelect={() => setProfile(item, 'developer', Boolean(item.developerLink))}
											>
												<Code class="h-4 w-4" />
												{item.developerLink
													? adminStrings.usersRemoveDeveloper
													: adminStrings.usersMarkDeveloper}
											</DropdownMenu.Item>
											<DropdownMenu.Item
												onSelect={() =>
													setProfile(item, 'translator', Boolean(item.translatorLink))}
											>
												<Languages class="h-4 w-4" />
												{item.translatorLink
													? adminStrings.usersRemoveTranslator
													: adminStrings.usersMarkTranslator}
											</DropdownMenu.Item>
											{#if data.currentUserRole === 'admin' || data.currentUserRole === 'author'}
												<DropdownMenu.Separator />
												<DropdownMenu.Item
													onSelect={() =>
														setTimecodeAccess(
															item,
															item.timecodeAccess === 'whitelist' ? 'default' : 'whitelist'
														)}
												>
													<ShieldCheck class="h-4 w-4" />
													{item.timecodeAccess === 'whitelist'
														? 'Таймкоды: убрать из WL'
														: 'Таймкоды: в белый список'}
												</DropdownMenu.Item>
												<DropdownMenu.Item
													onSelect={() =>
														setTimecodeAccess(
															item,
															item.timecodeAccess === 'blacklist' ? 'default' : 'blacklist'
														)}
												>
													<ShieldBan class="h-4 w-4" />
													{item.timecodeAccess === 'blacklist'
														? 'Таймкоды: снять ЧС'
														: 'Таймкоды: в чёрный список'}
												</DropdownMenu.Item>
											{/if}
										</DropdownMenu.Content>
									</DropdownMenu.Root>
								</div>
							</div>
						{/if}
					</div>
				{/each}
			{/if}

			{#if data.pagination.totalItems > data.pagination.pageSize}
				<PaginationBar
					totalItems={data.pagination.totalItems}
					page={data.pagination.currentPage}
					pageSize={data.pagination.pageSize}
					onPageChange={goToUsersPage}
				/>
			{/if}
		</CardContent>
	</Card>
</div>

<BaseModal
	bind:open={grantOpen}
	title={adminStrings.usersGrantModalTitle}
	description={`${adminStrings.usersGrantModalDescPrefix}${price}${adminStrings.usersGrantModalDescSuffix}`}
	widthClass="sm:max-w-xl"
	onClose={() => (grantOpen = false)}
>
	{#if grantUser}
		<form
			method="POST"
			action="?/grant"
			use:enhance={() => {
				grantSubmitting = true;
				return async ({ result, update }) => {
					await update();
					grantSubmitting = false;
					if (result.type === 'success') grantOpen = false;
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="userId" value={grantUser.id} />
			<input type="hidden" name="mode" value={grantMode} />
			<input type="hidden" name="idempotencyKey" value={grantIdempotencyKey} />
			<div class="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5">
				<UserAvatar
					src={resolveUserAvatarSrc(grantUser)}
					name={grantUser.name}
					premium={Boolean(grantUser.subscription?.active)}
					size={36}
					decorative
				/>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-semibold">{grantUser.name}</p>
					<p class="truncate text-xs text-muted-foreground">{identityFor(grantUser)}</p>
				</div>
				<div class="text-right text-xs">
					<p class="text-muted-foreground">{adminStrings.usersNowLabel}</p>
					<p class="font-medium">{statusLabel(grantUser)}</p>
				</div>
			</div>

			{#if grantBlocked}
				<div
					class="flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
				>
					<Ban class="mt-0.5 h-4 w-4 shrink-0" />
					{adminStrings.usersGrantBlockedWarn}
				</div>
			{/if}

			<div class="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'days'
						? 'bg-background text-foreground shadow-xs'
						: 'text-muted-foreground'}"
					onclick={() => (grantMode = 'days')}>{adminStrings.usersGrantModeDays}</button
				>
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'amount'
						? 'bg-background text-foreground shadow-xs'
						: 'text-muted-foreground'}"
					onclick={() => (grantMode = 'amount')}>{adminStrings.usersGrantModeAmount}</button
				>
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'lifetime'
						? 'bg-background text-foreground shadow-xs'
						: 'text-muted-foreground'}"
					onclick={() => (grantMode = 'lifetime')}>{adminStrings.usersGrantModeLifetime}</button
				>
			</div>

			{#if grantMode === 'days'}
				<label class="block space-y-1.5 text-xs font-medium">
					{adminStrings.usersGrantDaysCountLabel}
					<Input name="days" type="number" min="1" max="36500" bind:value={grantDays} />
					<span class="block text-[11px] font-normal text-muted-foreground"
						>{adminStrings.usersGrantDaysExamplePrefix}{30 *
							price}{adminStrings.usersGrantDaysExampleSuffix}</span
					>
				</label>
			{:else if grantMode === 'amount'}
				<label class="block space-y-1.5 text-xs font-medium">
					{adminStrings.usersGrantAmountLabel}
					<Input
						name="amountRub"
						type="number"
						min={price}
						max="1000000"
						bind:value={grantAmount}
					/>
					<span class="block text-[11px] font-normal text-muted-foreground">
						{grantDaysValue}
						{pluralDays(grantDaysValue)}{adminStrings.usersGrantRemainderMiddle}{Math.max(
							0,
							grantAmount - grantDaysValue * price
						)}{adminStrings.usersGrantRemainderSuffix}
					</span>
				</label>
			{:else}
				<div
					class="flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
				>
					<InfinityIcon class="mt-0.5 h-4 w-4 shrink-0" />
					{adminStrings.usersGrantLifetimeWarn}
				</div>
			{/if}

			<div
				class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-success-500/20 bg-success-500/5 p-3 text-xs"
			>
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersNowLabel}
					</p>
					<p class="mt-0.5 font-semibold">{currentSubscriptionLabel(grantUser)}</p>
				</div>
				<span class="text-success-600">→</span>
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersWillBecomeLabel}
					</p>
					<p class="mt-0.5 font-semibold">
						{grantMode === 'lifetime'
							? adminStrings.usersUnlimited
							: grantNewDate
								? formatDate(grantNewDate) +
									' · ' +
									grantDaysValue +
									' ' +
									pluralDays(grantDaysValue)
								: adminStrings.usersSpecifyAmount}
					</p>
				</div>
			</div>

			<label class="block space-y-1.5 text-xs font-medium">
				{adminStrings.usersCommentLabel}
				<span class="font-normal text-muted-foreground">{adminStrings.usersOptionalSuffix}</span>
				<textarea
					name="note"
					bind:value={grantNote}
					class="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
					placeholder={adminStrings.usersGrantNotePlaceholder}></textarea>
				<span class="block text-[11px] font-normal text-muted-foreground"
					>{adminStrings.usersGrantNoteHint}</span
				>
			</label>

			{#if form?.error}
				<div
					class="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive"
					role="alert"
				>
					{form.error}
				</div>
			{/if}

			<div class="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
				<p class="max-w-70 text-[11px] text-muted-foreground">
					{adminStrings.usersGrantAuditHint}
				</p>
				<div class="flex gap-2">
					<Button type="button" variant="outline" onclick={() => (grantOpen = false)}
						>{strings.common.cancel}</Button
					>
					<Button
						type="submit"
						disabled={grantSubmitting || (grantMode !== 'lifetime' && grantDaysValue < 1)}
					>
						{grantMode === 'lifetime'
							? adminStrings.usersGrantLifetimeBtn
							: grantMode === 'amount'
								? adminStrings.usersGrantAmountBtnPrefix +
									grantDaysValue +
									' ' +
									pluralDays(grantDaysValue)
								: adminStrings.usersGrantDaysBtnPrefix +
									grantDaysValue +
									' ' +
									pluralDays(grantDaysValue)}
					</Button>
				</div>
			</div>
		</form>
	{/if}
</BaseModal>

<BaseModal
	bind:open={detailsOpen}
	title={adminStrings.usersCardTitle}
	description={adminStrings.usersCardDesc}
	widthClass="sm:max-w-xl"
	onClose={closeDetails}
>
	{#if data.selectedUser}
		{@const selected = data.selectedUser}
		<div class="space-y-4">
			<div class="flex items-center gap-3">
				<UserAvatar
					src={resolveUserAvatarSrc(selected)}
					name={selected.name}
					premium={Boolean(selected.subscription?.active)}
					size={48}
					decorative
				/>
				<div class="min-w-0 flex-1">
					<p class="flex flex-wrap items-center gap-2 text-base font-semibold">
						{selected.name}
						<span
							class="rounded-full border px-2 py-0.5 text-[10px] font-semibold {statusClass(
								selected
							)}">{statusLabel(selected)}</span
						>
					</p>
					<p class="truncate text-xs text-muted-foreground">{identityFor(selected)}</p>
					<p class="truncate font-mono text-[10px] text-muted-foreground">{selected.id}</p>
					<p class="mt-0.5 text-[10px] text-muted-foreground">
						{adminStrings.usersRegisteredPrefix}{formatDate(selected.createdAt)}
					</p>
				</div>
			</div>

			<div class="rounded-lg border border-success-500/20 bg-success-500/5 p-3">
				<div class="flex items-center justify-between gap-2">
					<div>
						<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
							{adminStrings.usersSubLabel}
						</p>
						<p class="mt-0.5 text-sm font-semibold">{expiryLabel(selected)}</p>
					</div>
					<Crown class="h-5 w-5 text-success-500" />
				</div>
				<div class="mt-2 flex flex-wrap gap-1.5">
					{#if selected.subscription?.telegramActive}<Badge
							variant="outline"
							class="gap-1 text-[10px]"><TelegramIcon class="h-3 w-3" decorative />Telegram</Badge
						>{/if}
					{#if selected.subscription?.discordActive}<Badge
							variant="outline"
							class="gap-1 text-[10px]"><DiscordIcon class="h-3 w-3" decorative />Discord</Badge
						>{/if}
					{#if selected.subscription?.isLifetime}<Badge variant="outline" class="gap-1 text-[10px]"
							><InfinityIcon class="h-3 w-3" />{adminStrings.usersStatusLifetime}</Badge
						>{/if}
					{#if selected.subscription?.expiresAt}<Badge variant="outline" class="gap-1 text-[10px]"
							><Gift class="h-3 w-3" />{adminStrings.usersManualBadge}</Badge
						>{/if}
				</div>
				<div class="mt-3 flex flex-wrap gap-2">
					<Button size="sm" onclick={openGrantForSelected} class="gap-1"
						><Gift class="h-3.5 w-3.5" />{adminStrings.usersGrantBtn}</Button
					>
					<Button size="sm" variant="outline" onclick={openAdjustForSelected} class="gap-1"
						><SlidersHorizontal class="h-3.5 w-3.5" />{adminStrings.usersAdjustBtn}</Button
					>
					<form method="POST" action="?/check" use:enhance>
						<input type="hidden" name="userId" value={selected.id} />
						<Button type="submit" size="sm" variant="outline" class="gap-1"
							><RefreshCw class="h-3.5 w-3.5" />{adminStrings.usersCheckSourcesBtn}</Button
						>
					</form>
					{#if selected.subscription?.revoked}
						<form method="POST" action="?/restore" use:enhance>
							<input type="hidden" name="userId" value={selected.id} />
							<Button type="submit" size="sm" variant="default"
								>{adminStrings.usersRestoreBtn}</Button
							>
						</form>
					{:else}
						<form method="POST" action="?/revoke" use:enhance>
							<input type="hidden" name="userId" value={selected.id} />
							<Button type="submit" size="sm" variant="ghost">{adminStrings.usersRevokeBtn}</Button>
						</form>
					{/if}
					{#if selected.subscription?.blocked}
						<form method="POST" action="?/block" use:enhance>
							<input type="hidden" name="userId" value={selected.id} />
							<input type="hidden" name="blocked" value="0" />
							<Button type="submit" size="sm" variant="outline"
								>{adminStrings.usersUnblockBtn}</Button
							>
						</form>
					{:else}
						<form method="POST" action="?/block" use:enhance>
							<input type="hidden" name="userId" value={selected.id} />
							<input type="hidden" name="blocked" value="1" />
							<Button type="submit" size="sm" variant="destructive"
								>{adminStrings.usersBlockBtn}</Button
							>
						</form>
					{/if}
				</div>
			</div>

			<div class="grid grid-cols-3 gap-2 rounded-lg border border-border/60 p-3 text-xs">
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersRevenueLabel}
					</p>
					<p class="mt-0.5 text-sm font-semibold">{formatMoney(selected.donations.totalRub)} ₽</p>
				</div>
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersDonationsCountLabel}
					</p>
					<p class="mt-0.5 text-sm font-semibold">{selected.donations.donationsCount}</p>
				</div>
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersLastLabel}
					</p>
					<p class="mt-0.5 text-sm font-semibold">
						{selected.donations.lastDonationAt
							? formatDateTime(selected.donations.lastDonationAt)
							: '—'}
					</p>
				</div>
			</div>

			{#if data.selectedDonations && data.selectedDonations.length > 0}
				<div>
					<h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
						<Wallet class="h-4 w-4" />{adminStrings.usersCountedDonationsTitle} ({data
							.selectedDonations.length})
					</h3>
					<div class="max-h-44 space-y-1 overflow-y-auto overscroll-contain rounded-lg border p-2">
						{#each data.selectedDonations as donation (donation.id)}
							<div
								class="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
							>
								<div class="min-w-0">
									<p class="font-semibold">
										{formatMoney(donation.amountRub)} ₽
										<span class="font-normal text-muted-foreground">· {donation.source}</span>
									</p>
									{#if donation.note}
										<p class="truncate text-[10px] text-muted-foreground">{donation.note}</p>
									{/if}
								</div>
								<div class="flex shrink-0 items-center gap-2">
									<time class="text-[10px] text-muted-foreground"
										>{formatDateTime(donation.createdAt)}</time
									>
									<form method="POST" action="?/deleteDonation" use:enhance>
										<input type="hidden" name="userId" value={selected.id} />
										<input type="hidden" name="donationId" value={donation.id} />
										<Button
											type="submit"
											size="icon"
											variant="ghost"
											class="h-6 w-6 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
											title={adminStrings.usersDeleteDonationTitle}
											aria-label={adminStrings.usersDeleteDonationAria}
										>
											<Trash2 class="h-3.5 w-3.5" />
										</Button>
									</form>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			<div>
				<h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
					<History class="h-4 w-4" />{adminStrings.usersHistoryTitle}
				</h3>
				{#if data.selectedEvents.length === 0}
					<div
						class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground"
					>
						{adminStrings.usersNoEvents}
					</div>
				{:else}
					<div class="max-h-64 space-y-1 overflow-y-auto overscroll-contain rounded-lg border p-2">
						{#each data.selectedEvents as event (event.id)}
							<div
								class="flex items-start justify-between gap-3 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
							>
								<div class="min-w-0">
									<p class="font-medium">{eventLabel(event)}</p>
									<p class="truncate text-[10px] text-muted-foreground">{eventMeta(event)}</p>
								</div>
								<time
									class="shrink-0 text-[10px] text-muted-foreground"
									datetime={String(event.createdAt)}>{formatDateTime(event.createdAt)}</time
								>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<div class="flex justify-end">
				<Button variant="outline" onclick={closeDetails}>{strings.common.close}</Button>
			</div>
		</div>
	{/if}
</BaseModal>

<BaseModal
	bind:open={adjustOpen}
	title={adminStrings.usersAdjustModalTitle}
	description={adjustUser ? `${adjustUser.name} · ${identityFor(adjustUser)}` : undefined}
	widthClass="sm:max-w-lg"
>
	{#if adjustUser}
		<div class="space-y-5 py-1">
			<!-- Subscription adjustment -->
			<form
				method="POST"
				action="?/adjustSubscription"
				use:enhance={() => {
					adjustSubSubmitting = true;
					return async ({ result, update }) => {
						await update();
						adjustSubSubmitting = false;
						if (result.type === 'success') adjustOpen = false;
					};
				}}
				class="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4"
			>
				<input type="hidden" name="userId" value={adjustUser.id} />
				<input type="hidden" name="mode" value={adjustSubMode} />
				<div class="flex items-center justify-between gap-2">
					<h3 class="text-sm font-semibold">{adminStrings.usersSubLabel}</h3>
					<span class="text-xs text-muted-foreground">{currentSubscriptionLabel(adjustUser)}</span>
				</div>

				<div class="grid grid-cols-3 gap-1.5">
					<Button
						type="button"
						size="sm"
						variant={adjustSubMode === 'delta_days' ? 'default' : 'outline'}
						class="h-8 text-xs"
						disabled={Boolean(adjustUser.subscription?.isLifetime)}
						onclick={() => (adjustSubMode = 'delta_days')}
					>
						{adminStrings.usersAdjustDeltaDaysBtn}
					</Button>
					<Button
						type="button"
						size="sm"
						variant={adjustSubMode === 'exact_date' ? 'default' : 'outline'}
						class="h-8 text-xs"
						onclick={() => (adjustSubMode = 'exact_date')}
					>
						{adminStrings.usersAdjustExactDateBtn}
					</Button>
					<Button
						type="button"
						size="sm"
						variant={adjustSubMode === 'clear' ? 'destructive' : 'outline'}
						class="h-8 text-xs"
						onclick={() => (adjustSubMode = 'clear')}
					>
						{adminStrings.usersAdjustClearBtn}
					</Button>
				</div>

				{#if adjustSubMode === 'delta_days'}
					<label class="block space-y-1 text-xs">
						<span class="text-muted-foreground">{adminStrings.usersAdjustDeltaDaysHint}</span>
						<Input
							name="deltaDays"
							type="number"
							bind:value={adjustDeltaDays}
							placeholder="-30"
							required
						/>
					</label>
				{:else if adjustSubMode === 'exact_date'}
					<label class="block space-y-1 text-xs">
						<span class="text-muted-foreground">{adminStrings.usersAdjustExactDateHint}</span>
						<DateTimePicker name="exactDate" mode="date" bind:value={adjustExactDate} required />
					</label>
				{:else}
					<p class="text-xs text-destructive">
						{adminStrings.usersAdjustClearWarn}
					</p>
				{/if}

				<label class="block space-y-1 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersAdjustReasonLabel}</span>
					<Input
						name="note"
						bind:value={adjustSubNote}
						placeholder={adminStrings.usersAdjustSubPlaceholder}
						maxlength={500}
					/>
				</label>

				<div class="flex justify-end">
					<Button type="submit" size="sm" disabled={adjustSubSubmitting}>
						{adjustSubSubmitting ? strings.common.saving : adminStrings.usersAdjustApplySubBtn}
					</Button>
				</div>
			</form>

			<!-- Donation balance adjustment -->
			<form
				method="POST"
				action="?/adjustDonations"
				use:enhance={() => {
					adjustDonationSubmitting = true;
					return async ({ result, update }) => {
						await update();
						adjustDonationSubmitting = false;
						if (result.type === 'success') adjustOpen = false;
					};
				}}
				class="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4"
			>
				<input type="hidden" name="userId" value={adjustUser.id} />
				<div class="flex items-center justify-between gap-2">
					<h3 class="text-sm font-semibold">{adminStrings.usersAdjustDonationsTitle}</h3>
					<span class="font-mono text-xs font-semibold">
						{adminStrings.usersAdjustCurrentBalancePrefix}{formatMoney(
							adjustUser.donations.totalRub
						)} ₽
					</span>
				</div>

				<label class="block space-y-1 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersAdjustDeltaRubHint}</span>
					<Input
						name="deltaRub"
						type="number"
						bind:value={adjustDeltaRub}
						placeholder="-500"
						required
					/>
				</label>

				<label class="block space-y-1 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersAdjustReasonLabel}</span>
					<Input
						name="note"
						bind:value={adjustDonationNote}
						placeholder={adminStrings.usersAdjustDonationPlaceholder}
						maxlength={500}
					/>
				</label>

				<div class="flex justify-end">
					<Button type="submit" size="sm" variant="secondary" disabled={adjustDonationSubmitting}>
						{adjustDonationSubmitting
							? strings.common.saving
							: adminStrings.usersAdjustDonationsBtn}
					</Button>
				</div>
			</form>
		</div>
	{/if}
</BaseModal>

<BaseModal
	bind:open={roleModalOpen}
	title={adminStrings.usersRoleModalTitle}
	description={adminStrings.usersRoleModalDesc}
	widthClass="sm:max-w-md"
	onClose={cancelRoleChange}
>
	{#if roleTarget}
		<form
			method="POST"
			action="?/setRole"
			use:enhance={() => {
				roleSubmitting = true;
				return async ({ result, update }) => {
					await update();
					roleSubmitting = false;
					if (result.type === 'success') {
						if (roleTarget) delete roleDrafts[roleTarget.id];
						roleTarget = null;
						roleModalOpen = false;
					}
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="id" value={roleTarget.id} />
			<input type="hidden" name="role" value={roleValue} />
			<div class="rounded-lg border bg-muted/40 p-3 text-sm">
				<p class="font-semibold">{roleTarget.name}</p>
				<p class="truncate text-xs text-muted-foreground">{identityFor(roleTarget)}</p>
				<p class="mt-2 flex flex-wrap items-center gap-2 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersRoleCurrentPrefix}</span>
					<strong
						>{roleTarget.role === 'admin'
							? adminStrings.usersRoleAdmin
							: adminStrings.usersRoleUser}</strong
					>
					<span class="text-muted-foreground">→</span>
					<strong
						class={roleValue === 'admin'
							? 'text-success-600 dark:text-success-400'
							: 'text-warning-600 dark:text-warning-400'}
					>
						{roleValue === 'admin' ? adminStrings.usersRoleAdmin : adminStrings.usersRoleUser}
					</strong>
				</p>
			</div>
			<div
				class="rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
			>
				{#if roleValue === 'admin'}
					{adminStrings.usersRoleGrantAdminWarn}
				{:else}
					{adminStrings.usersRoleRevokeAdminWarn}
				{/if}
			</div>
			{#if form?.error}
				<div
					class="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive"
					role="alert"
				>
					{form.error}
				</div>
			{/if}
			<div class="flex justify-end gap-2">
				<Button type="button" variant="outline" onclick={cancelRoleChange}
					>{strings.common.cancel}</Button
				>
				<Button type="submit" disabled={roleSubmitting}>
					{roleSubmitting ? strings.common.saving : adminStrings.usersConfirmBtn}
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>

<BaseModal
	bind:open={authorModalOpen}
	title={adminStrings.usersAuthorModalTitle}
	description={adminStrings.usersAuthorModalDesc}
	widthClass="sm:max-w-lg"
	onClose={() => (authorModalOpen = false)}
>
	{#if authorTarget}
		<form
			method="POST"
			action="?/setAuthor"
			use:enhance={() => {
				authorSubmitting = true;
				return async ({ result, update }) => {
					await update();
					authorSubmitting = false;
					if (result.type === 'success') authorModalOpen = false;
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="userId" value={authorTarget.id} />
			<div class="rounded-lg border bg-muted/30 p-3 text-sm">
				<p class="font-semibold">{authorTarget.name}</p>
				<p class="mt-1 text-xs text-muted-foreground">{adminStrings.usersAuthorWillBecome}</p>
			</div>
			{#if data.authorUser && data.authorUser.id !== authorTarget.id}
				<div
					class="rounded-lg border border-warning-500/30 bg-warning-500/10 p-3 text-xs text-warning-800 dark:text-warning-200"
				>
					{adminStrings.usersAuthorCurrentPrefix}<strong>{data.authorUser.name}</strong
					>{adminStrings.usersAuthorCurrentSuffix}
				</div>
			{/if}
			<p class="text-xs text-muted-foreground">
				{adminStrings.usersAuthorStatsNote}
			</p>
			<div class="flex justify-end gap-2">
				<Button type="button" variant="outline" onclick={() => (authorModalOpen = false)}
					>{strings.common.cancel}</Button
				>
				<Button type="submit" disabled={authorSubmitting}>
					{authorSubmitting ? adminStrings.usersAssigning : adminStrings.usersConfirmBtn}
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>
