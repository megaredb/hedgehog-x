<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import ListFilterBar from '$lib/components/common/ListFilterBar.svelte';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/components/ui/card';
	import DiscordIcon from '$lib/components/icons/DiscordIcon.svelte';
	import CryptoIcon from '$lib/components/common/CryptoIcon.svelte';
	import TelegramIcon from '$lib/components/icons/TelegramIcon.svelte';
	import {
		ArrowUpRight,
		Bell,
		CheckCircle2,
		Crown,
		Gift,
		Heart,
		Infinity as InfinityIcon,
		Lock,
		Bookmark,
		MessageCircle,
		Radio,
		RefreshCw,
		ShieldCheck
	} from '@lucide/svelte';
	import { pluralDays } from '$lib/subscriptions/domain';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let checking = $state(false);

	function formatDate(value: Date | string | null | undefined): string {
		if (!value) return '—';
		const date = value instanceof Date ? value : new Date(value);
		if (Number.isNaN(date.getTime())) return '—';
		return date
			.toLocaleDateString('ru-RU', {
				day: 'numeric',
				month: 'long',
				year: 'numeric',
				timeZone: 'Europe/Moscow'
			})
			.replace(/\s*г\.$/, '');
	}

	function formatDateTime(value: Date | string | number | null | undefined): string {
		if (!value) return '—';
		const date = value instanceof Date ? value : new Date(value);
		if (Number.isNaN(date.getTime())) return '—';
		return date.toLocaleString('ru-RU', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Europe/Moscow'
		});
	}

	function eventLabel(event: (typeof data.events)[number]): string {
		switch (event.type) {
			case 'grant':
				return event.afterLifetime
					? strings.subscription.eventGrantLifetime
					: strings.subscription.eventGrantDays(event.days ?? 0, pluralDays(event.days ?? 0));
			case 'donation':
				return (
					strings.subscription.eventDonation +
					(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
				);
			case 'balance_charge':
				return (
					strings.subscription.eventBalanceCharge +
					(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
				);
			case 'balance_credit':
				return (
					strings.subscription.eventBalanceCredit +
					(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
				);
			case 'revoke':
				return strings.subscription.eventRevoke;
			case 'restore':
				return strings.subscription.eventRestore;
			case 'set_expiry':
				return strings.subscription.eventSetExpiry;
			case 'block':
				return strings.subscription.eventBlock;
			case 'unblock':
				return strings.subscription.eventUnblock;
			case 'source_activate':
				return event.source === 'telegram'
					? strings.subscription.eventSourceActivateTg
					: strings.subscription.eventSourceActivateDc;
			case 'source_deactivate':
				return event.source === 'telegram'
					? strings.subscription.eventSourceDeactivateTg
					: strings.subscription.eventSourceDeactivateDc;
			case 'price_recalc':
				return strings.subscription.eventPriceRecalc;
			default:
				return event.type;
		}
	}

	const checkedAt = $derived(
		[data.summary.telegramCheckedAt, data.summary.discordCheckedAt]
			.filter(Boolean)
			.map((value) => new Date(value as Date | string).getTime())
			.sort((a, b) => b - a)[0] ?? null
	);
	const statusTitle = $derived(
		data.summary.blocked
			? strings.subscription.statusBlocked
			: data.summary.revoked
				? strings.subscription.statusRevoked
				: data.summary.isLifetime
					? strings.subscription.statusLifetime
					: data.summary.active
						? strings.subscription.statusActive
						: strings.subscription.statusInactive
	);
	const donationEvents = $derived(data.events.filter((event) => event.type === 'donation'));
	const recentDonations = $derived(donationEvents.slice(0, 10));
	const recentHistory = $derived(data.events.slice(0, 10));

	let donationsOpen = $state(false);
	let historyOpen = $state(false);
	let donationQuery = $state('');
	let donationSort = $state('new');
	let donationPeriod = $state('all');
	let donationSource = $state('all');
	let historyQuery = $state('');
	let historySort = $state('new');
	let historyPeriod = $state('all');
	let historySource = $state('all');

	const donationSortOptions = [
		{ value: 'new', label: strings.subscription.sortNew },
		{ value: 'old', label: strings.subscription.sortOld },
		{ value: 'amount_desc', label: strings.subscription.sortAmountDesc },
		{ value: 'amount_asc', label: strings.subscription.sortAmountAsc }
	];
	const donationSourceOptions = [
		{ value: 'all', label: strings.subscription.sourceAll },
		{ value: 'sber', label: strings.subscription.sourceSber },
		{ value: 'manual', label: strings.subscription.sourceManual },
		{ value: 'ton', label: strings.subscription.sourceTon },
		{ value: 'stars', label: 'Telegram Stars' },
		{ value: 'boosty', label: 'Boosty' }
	];
	const historySortOptions = [
		{ value: 'new', label: strings.subscription.sortNew },
		{ value: 'old', label: strings.subscription.sortOld }
	];
	const historySourceOptions = [
		{ value: 'all', label: strings.subscription.sourceAll },
		{ value: 'sber', label: strings.subscription.sourceSber },
		{ value: 'manual', label: strings.subscription.sourceManual },
		{ value: 'ton', label: strings.subscription.sourceTon },
		{ value: 'stars', label: 'Telegram Stars' },
		{ value: 'boosty', label: 'Boosty' },
		{ value: 'telegram', label: 'Telegram' },
		{ value: 'discord', label: 'Discord' },
		{ value: 'balance', label: strings.subscription.sourceBalance }
	];

	function sourceKey(event: (typeof data.events)[number]): string {
		return event.source;
	}

	function inPeriod(value: Date | string, period: string): boolean {
		if (period === 'all') return true;
		return new Date(value).getTime() >= Date.now() - Number(period) * 86400000;
	}

	const filteredDonations = $derived.by(() => {
		const query = donationQuery.trim().toLowerCase();
		return donationEvents
			.filter((event) => {
				if (!inPeriod(event.createdAt, donationPeriod)) return false;
				if (donationSource !== 'all' && sourceKey(event) !== donationSource) return false;
				return (
					!query ||
					[event.note, String(event.amountRub)]
						.filter(Boolean)
						.some((value) => value!.toLowerCase().includes(query))
				);
			})
			.sort((a, b) => {
				if (donationSort === 'old')
					return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
				if (donationSort === 'amount_desc') return (b.amountRub ?? 0) - (a.amountRub ?? 0);
				if (donationSort === 'amount_asc') return (a.amountRub ?? 0) - (b.amountRub ?? 0);
				return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
			});
	});

	const filteredHistory = $derived.by(() => {
		const query = historyQuery.trim().toLowerCase();
		return data.events
			.filter((event) => {
				if (!inPeriod(event.createdAt, historyPeriod)) return false;
				if (historySource !== 'all' && sourceKey(event) !== historySource) return false;
				return (
					!query ||
					[eventLabel(event), event.note, event.source]
						.filter(Boolean)
						.some((value) => value!.toLowerCase().includes(query))
				);
			})
			.sort((a, b) =>
				historySort === 'old'
					? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
					: new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
			);
	});
	const lastExpiredAt = $derived(data.summary.expiredAt ?? data.lastExpiresAt);
	const statusText = $derived(
		data.summary.blocked
			? data.summary.blockedReason || strings.subscription.statusBlockedTextFallback
			: data.summary.revoked
				? data.summary.revokedDaysLeft != null
					? strings.subscription.statusRevokedWithDays(
							data.summary.revokedDaysLeft,
							pluralDays(data.summary.revokedDaysLeft)
						)
					: strings.subscription.statusRevokedNoDays
				: data.summary.isLifetime
					? strings.subscription.statusLifetimeText
					: data.summary.expiresAt
						? strings.subscription.statusAdminUntil(formatDate(data.summary.expiresAt)) +
							(data.summary.daysLeft != null
								? strings.subscription.statusDaysLeftSuffix(
										data.summary.daysLeft,
										pluralDays(data.summary.daysLeft)
									)
								: '')
						: lastExpiredAt
							? strings.subscription.statusExpiredAt(formatDateTime(lastExpiredAt))
							: data.summary.boostyActive
								? strings.subscription.statusBoostyActive
								: strings.subscription.statusInactiveHint
	);
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
	<meta name="description" content={strings.subscription.metaDescription} />
	<title
		>{pageTitle(
			data.isGuest ? strings.subscription.guestTitle : strings.subscription.myTitle
		)}</title
	>
</svelte:head>

<div class="layout-content space-y-6 py-6">
	{#if data.isGuest}
		<header class="max-w-3xl">
			<Badge variant="outline" class="mb-3 gap-1.5">
				<Crown class="h-3.5 w-3.5" />
				{strings.subscription.premiumBadge}
			</Badge>
			<h1 class="type-page-title">
				{strings.subscription.guestTitle}
			</h1>
			<p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
				{strings.subscription.guestIntro}
			</p>
		</header>

		<Card
			class="overflow-hidden border-amber-500/20 bg-linear-to-br from-amber-500/10 via-card to-card"
		>
			<CardContent class="grid gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
				<div>
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-300"
						>
							<Crown class="h-4 w-4" />
							{strings.subscription.premiumBadge}
						</span>
						<Badge variant="outline" class="text-xs"
							>{strings.subscription.pricePerDay(data.price)}</Badge
						>
					</div>
					<h2 class="type-section-title mt-2">
						{strings.subscription.guestHeroTitle}
					</h2>
					<p class="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
						{strings.subscription.guestHeroDesc}
					</p>
				</div>
				<div class="flex flex-col gap-2 sm:flex-row md:flex-col">
					<Button
						size="lg"
						class="gap-2"
						href={`${resolve('/auth')}?from=${encodeURIComponent('/subscription')}`}
					>
						{strings.subscription.signInAndSubscribe}
						<ArrowUpRight class="h-4 w-4" />
					</Button>
					<Button
						variant="outline"
						size="lg"
						href={data.config.boostyBlogUrl}
						target="_blank"
						rel="noreferrer"
					>
						{strings.subscription.openBoosty}
					</Button>
				</div>
			</CardContent>
		</Card>

		<section>
			<div class="mb-3 flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 class="type-section-title">
						{strings.subscription.whatsIncludedTitle}
					</h2>
					<p class="text-xs text-muted-foreground">{strings.subscription.whatsIncludedDesc}</p>
				</div>
				<span class="text-xs text-muted-foreground">{strings.subscription.whatsIncludedCount}</span>
			</div>
			<div class="flex flex-wrap gap-3">
				<div class="grow basis-48 rounded-xl border border-sky-500/20 bg-sky-500/4 p-4">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400"
					>
						<MessageCircle class="h-4 w-4" />
					</div>
					<p class="mt-3 text-sm font-semibold">{strings.subscription.perkTelegramTitle}</p>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						{strings.subscription.perkTelegramDesc}
					</p>
				</div>
				<div class="grow basis-48 rounded-xl border border-violet-500/20 bg-violet-500/4 p-4">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400"
					>
						<DiscordIcon class="h-4 w-4" />
					</div>
					<p class="mt-3 text-sm font-semibold">{strings.subscription.perkDiscordTitle}</p>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						{strings.subscription.perkDiscordDesc}
					</p>
				</div>
				<div class="grow basis-48 rounded-xl border border-amber-500/20 bg-amber-500/4 p-4">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400"
					>
						<Crown class="h-4 w-4" />
					</div>
					<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBadgeTitle}</p>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						{strings.subscription.perkBadgeDesc}
					</p>
				</div>
				<div class="grow basis-48 rounded-xl border border-emerald-500/20 bg-emerald-500/4 p-4">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
					>
						<Radio class="h-4 w-4" />
					</div>
					<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBroadcastsTitle}</p>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						{strings.subscription.perkBroadcastsDesc}
					</p>
				</div>
				<div class="grow basis-48 rounded-xl border border-rose-500/20 bg-rose-500/4 p-4">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400"
					>
						<Bookmark class="h-4 w-4" />
					</div>
					<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBookmarksTitle}</p>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						{strings.subscription.perkBookmarksDesc}
					</p>
				</div>
			</div>
		</section>

		<Card class="border-border/60">
			<CardContent class="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
				<div>
					<h2 class="text-sm font-bold">{strings.subscription.howToGetAccessTitle}</h2>
					<ol class="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
						<li class="flex gap-2">
							<span class="text-foreground">1.</span>
							{strings.subscription.howToStep1}
						</li>
						<li class="flex gap-2">
							<span class="text-foreground">2.</span>
							{strings.subscription.howToStep2(data.price)}
						</li>
						<li class="flex gap-2">
							<span class="text-foreground">3.</span>
							{strings.subscription.howToStep3}
						</li>
					</ol>
				</div>
				<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
					<p class="text-xs font-semibold">{strings.subscription.oneTimeDonationTitle}</p>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						{strings.subscription.oneTimeDonationGuestDesc(data.price)}
					</p>
					<Button href={resolve('/support')} variant="outline" size="sm" class="mt-3 gap-1">
						{strings.subscription.supportProjectBtn}
						<Heart class="h-3.5 w-3.5" />
					</Button>
				</div>
			</CardContent>
		</Card>

		<p class="text-xs text-muted-foreground">
			{strings.subscription.accountBindingFootnote}
		</p>
	{:else}
		<header>
			<h1 class="type-page-title">{strings.subscription.myTitle}</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				{strings.subscription.mySubtitle}
			</p>
		</header>

		{#if form?.error}
			<div
				class="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				{form.error}
			</div>
		{:else if form?.success}
			<div
				class={form.warning
					? 'rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-100'
					: 'rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300'}
				role="status"
			>
				{form.message ?? strings.subscription.doneFallback}
			</div>
		{/if}

		{#if data.priceNotices.length > 0}
			<div class="space-y-2">
				{#each data.priceNotices as notice (notice.id)}
					<div
						class="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:text-amber-100"
					>
						<div class="flex gap-2">
							<Bell class="mt-0.5 h-4 w-4 shrink-0" />
							<div>
								<p class="font-semibold">
									{strings.subscription.priceChangedTitle(notice.oldPrice, notice.newPrice)}
								</p>
								<p class="mt-1 text-xs opacity-90">
									{notice.scope === 'all'
										? strings.subscription.priceChangedAllScope
										: strings.subscription.priceChangedNewScope}
								</p>
							</div>
						</div>
						<form method="POST" action="?/dismissNotice" use:enhance>
							<input type="hidden" name="noticeId" value={notice.id} />
							<Button
								type="submit"
								variant="ghost"
								size="sm"
								class="shrink-0 text-amber-900 hover:bg-amber-500/10 dark:text-amber-100"
								>{strings.common.close}</Button
							>
						</form>
					</div>
				{/each}
			</div>
		{/if}

		{#if data.summary.blocked}
			<div
				class="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
			>
				<Lock class="mt-0.5 h-4 w-4 shrink-0" />
				{data.summary.blockedReason || strings.subscription.blockedFallback}
			</div>
		{/if}

		<Card
			class="overflow-hidden border-emerald-500/20 bg-linear-to-br from-emerald-500/10 via-background to-amber-500/10 py-0"
		>
			<CardContent class="p-4 sm:p-6">
				<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
					<div class="min-w-0">
						<div
							class="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase"
						>
							<span
								class="h-1.5 w-1.5 rounded-full {data.summary.active
									? 'bg-emerald-500'
									: 'bg-muted-foreground'}"
							></span>
							{strings.subscription.statusLabel}
							<span
								class="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold tracking-normal text-foreground normal-case sm:hidden"
							>
								{#if data.summary.blocked || data.summary.revoked}<Lock
										class="h-4 w-4 text-muted-foreground"
									/>
								{:else if data.summary.isLifetime}<InfinityIcon class="h-4 w-4 text-amber-500" />
								{:else if data.summary.active}<CheckCircle2 class="h-4 w-4 text-emerald-500" />
								{:else}<Lock class="h-4 w-4 text-muted-foreground" />{/if}
								{#if data.summary.daysLeft != null}
									<span>{data.summary.daysLeft} {pluralDays(data.summary.daysLeft)}</span>
								{/if}
							</span>
						</div>
						<h2 class="type-section-title mt-2 flex flex-wrap items-center gap-2">
							{statusTitle}
							{#if data.summary.isLifetime && !data.summary.blocked && !data.summary.revoked}<InfinityIcon
									class="h-6 w-6 text-amber-500"
								/>{/if}
						</h2>
						<p class="mt-1 max-w-xl text-sm text-muted-foreground">{statusText}</p>
						{#if !data.summary.active && data.balanceRub > 0 && data.balanceRub < data.price}
							<div
								class="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-100"
							>
								{strings.subscription.needForNextDayPrefix} <strong>{data.price} ₽</strong>{strings
									.subscription.needForNextDayMissing}
								<strong>{(data.price - data.balanceRub).toLocaleString('ru-RU')} ₽</strong>.
							</div>
						{/if}
						<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
							<span
								>{strings.subscription.balanceLabel}
								<strong class="text-foreground">{data.balanceRub.toLocaleString('ru-RU')} ₽</strong
								></span
							>
							<span
								>{strings.subscription.donatedLabel}
								<strong class="text-foreground"
									>{data.donations.totalRub.toLocaleString('ru-RU')} ₽</strong
								></span
							>
							<span
								>{strings.subscription.donationsCountLabel}
								<strong class="text-foreground">{data.donations.donationsCount}</strong></span
							>
							{#if data.donations.lastDonationAt}<span
									>{strings.subscription.lastDonationLabel}
									<strong class="text-foreground"
										>{formatDateTime(data.donations.lastDonationAt)}</strong
									></span
								>{/if}
						</div>
						<div class="mt-3 flex flex-wrap gap-1.5">
							{#if data.summary.telegramActive}<Badge variant="outline" class="gap-1 text-xs"
									><TelegramIcon class="h-3 w-3" />Boosty · Telegram</Badge
								>{/if}
							{#if data.summary.discordActive}<Badge variant="outline" class="gap-1 text-xs"
									><DiscordIcon class="h-3 w-3" />Boosty · Discord</Badge
								>{/if}
							{#if data.summary.expiresAt}<Badge variant="outline" class="gap-1 text-xs"
									><Gift class="h-3 w-3" />{strings.subscription.sourceAdminBadge}</Badge
								>{/if}
							{#if data.summary.isLifetime}<Badge variant="outline" class="gap-1 text-xs"
									><InfinityIcon class="h-3 w-3" />{strings.subscription.sourceLifetimeBadge}</Badge
								>{/if}
							{#if !data.summary.boostyActive && !data.summary.expiresAt && !data.summary.isLifetime}<Badge
									variant="outline"
									class="gap-1 text-xs">{strings.subscription.noActiveSourcesBadge}</Badge
								>{/if}
						</div>
					</div>
					<div class="hidden shrink-0 flex-col items-start gap-2 sm:flex sm:items-end">
						<div
							class="flex h-20 w-20 items-center justify-center rounded-full border bg-background/70 shadow-xs"
						>
							{#if data.summary.blocked || data.summary.revoked}<Lock
									class="h-8 w-8 text-muted-foreground"
								/>
							{:else if data.summary.isLifetime}<InfinityIcon class="h-8 w-8 text-amber-500" />
							{:else if data.summary.active}<CheckCircle2 class="h-8 w-8 text-emerald-500" />
							{:else}<Lock class="h-8 w-8 text-muted-foreground" />{/if}
						</div>
						{#if data.summary.daysLeft != null}<span class="text-xs font-semibold"
								>{data.summary.daysLeft} {pluralDays(data.summary.daysLeft)}</span
							>{/if}
					</div>
				</div>

				<div
					class="mt-3 flex flex-wrap items-center gap-2 border-t border-border/50 pt-3 sm:mt-4 sm:pt-4"
				>
					<form
						method="POST"
						action="?/check"
						use:enhance={() => {
							checking = true;
							return async ({ update }) => {
								await update();
								checking = false;
							};
						}}
					>
						<Button
							type="submit"
							variant="outline"
							size="sm"
							disabled={checking}
							class="gap-1 max-sm:px-2 max-sm:text-xs"
						>
							<RefreshCw class="h-3.5 w-3.5 {checking ? 'animate-spin' : ''}" />
							{checking
								? strings.subscription.checkingEllipsis
								: strings.subscription.checkStatusBtn}
						</Button>
					</form>
					<Button
						href={data.config.boostyBlogUrl}
						target="_blank"
						rel="noreferrer"
						size="sm"
						class="gap-1 max-sm:px-2 max-sm:text-xs"
					>
						{strings.subscription.subscribeBoostyBtn}<ArrowUpRight class="h-3.5 w-3.5" />
					</Button>
					<Button
						href={resolve('/support')}
						variant="ghost"
						size="sm"
						class="gap-1 max-sm:px-2 max-sm:text-xs"
						>{strings.subscription.supportProjectBtn}<Heart class="h-3.5 w-3.5" /></Button
					>
					<span class="ml-auto text-xs text-muted-foreground">
						{checkedAt
							? strings.subscription.checkedAtLabel(formatDateTime(checkedAt))
							: strings.subscription.neverCheckedLabel}
					</span>
				</div>
			</CardContent>
		</Card>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
			<div class="min-w-0 space-y-4">
				<Card class="overflow-hidden border-border/60 pt-0">
					<CardHeader
						class="flex flex-row items-center gap-4 border-b border-border/50 bg-linear-to-r from-amber-500/10 via-card to-card p-5 sm:p-6"
					>
						<div
							class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/20 dark:text-amber-400"
						>
							<Crown class="h-5 w-5" />
						</div>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-2">
								<CardTitle class="text-base">{strings.subscription.whatSubGivesTitle}</CardTitle>
								<Badge variant="outline" class="text-xs">{strings.subscription.premiumBadge}</Badge>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">
								{strings.subscription.whatSubGivesDesc}
							</p>
						</div>
					</CardHeader>
					<CardContent class="flex flex-wrap gap-3 pt-4">
						<div
							class="grow basis-48 rounded-xl border border-border/50 bg-muted/10 p-4 transition hover:border-sky-500/30 hover:bg-sky-500/3"
						>
							<div class="flex items-start justify-between gap-3">
								<div
									class="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400"
								>
									<TelegramIcon class="h-4 w-4" />
								</div>
								<Badge variant="outline" class="text-xs"
									>{data.summary.telegramActive
										? strings.subscription.statusConnected
										: data.telegram
											? strings.subscription.statusChecking
											: strings.subscription.statusNotLinked}</Badge
								>
							</div>
							<p class="mt-3 text-sm font-semibold">{strings.subscription.perkTelegramTitle}</p>
							<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
								{strings.subscription.perkTelegramDesc}
							</p>
						</div>
						<div
							class="grow basis-48 rounded-xl border border-border/50 bg-muted/10 p-4 transition hover:border-violet-500/30 hover:bg-violet-500/3"
						>
							<div class="flex items-start justify-between gap-3">
								<div
									class="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400"
								>
									<DiscordIcon class="h-4 w-4" />
								</div>
								<Badge variant="outline" class="text-xs"
									>{data.summary.discordActive
										? strings.subscription.statusConnected
										: data.discord
											? strings.subscription.statusChecking
											: strings.subscription.statusNotLinked}</Badge
								>
							</div>
							<p class="mt-3 text-sm font-semibold">{strings.subscription.perkDiscordTitle}</p>
							<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
								{strings.subscription.perkDiscordDesc}
							</p>
						</div>
						<div
							class="grow basis-48 rounded-xl border border-border/50 bg-muted/10 p-4 transition hover:border-amber-500/30 hover:bg-amber-500/3"
						>
							<div class="flex items-start justify-between gap-3">
								<div
									class="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400"
								>
									<Crown class="h-4 w-4" />
								</div>
								<Badge variant="outline" class="text-xs">{strings.subscription.badgeTag}</Badge>
							</div>
							<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBadgeTitle}</p>
							<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
								{strings.subscription.perkBadgeDesc}
							</p>
						</div>
						<div
							class="grow basis-48 rounded-xl border border-border/50 bg-muted/10 p-4 transition hover:border-emerald-500/30 hover:bg-emerald-500/3"
						>
							<div class="flex items-start justify-between gap-3">
								<div
									class="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
								>
									<Radio class="h-4 w-4" />
								</div>
								<Badge variant="outline" class="text-xs">{strings.subscription.broadcastsTag}</Badge
								>
							</div>
							<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBroadcastsTitle}</p>
							<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
								{strings.subscription.perkBroadcastsDesc}
							</p>
						</div>
						<div
							class="grow basis-48 rounded-xl border border-border/50 bg-muted/10 p-4 transition hover:border-rose-500/30 hover:bg-rose-500/3"
						>
							<div class="flex items-start justify-between gap-3">
								<div
									class="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400"
								>
									<Bookmark class="h-4 w-4" />
								</div>
								<Badge variant="outline" class="text-xs">{strings.subscription.bookmarksTag}</Badge>
							</div>
							<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBookmarksTitle}</p>
							<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
								{strings.subscription.perkBookmarksDesc}
							</p>
						</div>
					</CardContent>
				</Card>

				<Card class="border-border/60">
					<CardHeader class="pb-3"
						><CardTitle class="text-base"
							>{data.summary.active
								? strings.subscription.howToExtend
								: strings.subscription.howToGet}</CardTitle
						></CardHeader
					>
					<CardContent class="grid gap-3 sm:grid-cols-2">
						<div class="rounded-lg border bg-background p-3">
							<p class="text-xs font-semibold">Boosty</p>
							<p class="mt-1 text-xs text-muted-foreground">
								{strings.subscription.boostyCardDesc}
							</p>
							<p class="mt-2 text-xs text-muted-foreground">
								{strings.subscription.boostyCardHint}
							</p>
						</div>
						<div class="rounded-lg border bg-background p-3">
							<p class="text-xs font-semibold">{strings.subscription.oneTimeDonationTitle}</p>
							<p class="mt-1 text-xs text-muted-foreground">
								{strings.subscription.oneTimeDonationUserDesc(data.price)}
							</p>
							<p class="mt-2 text-xs text-muted-foreground">
								{strings.subscription.oneTimeCardHint}
							</p>
						</div>
					</CardContent>
				</Card>

				<Card class="border-border/60">
					<CardHeader class="flex flex-row items-center justify-between pb-3">
						<CardTitle class="text-base">{strings.subscription.donationsCardTitle}</CardTitle>
						<div class="flex items-center gap-2">
							<Badge variant="outline">{data.donations.totalRub.toLocaleString('ru-RU')} ₽</Badge>
							<Button variant="ghost" size="sm" onclick={() => (donationsOpen = true)}
								>{strings.subscription.allBtn}</Button
							>
						</div>
					</CardHeader>
					<CardContent>
						{#if donationEvents.length === 0}
							<div
								class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground"
							>
								{strings.subscription.donationsEmpty}
							</div>
						{:else}
							<div class="space-y-1">
								{#each recentDonations as event (event.id)}
									<div
										class="flex items-start justify-between gap-3 border-b border-border/40 py-2 text-xs last:border-0"
									>
										<div class="min-w-0">
											<p class="flex items-center gap-1.5 font-medium">
												{#if event.source === 'ton'}
													<CryptoIcon symbol="ton" size={14} />
												{/if}
												{event.amountRub?.toLocaleString('ru-RU')} ₽
												{#if event.type === 'donation'}
													<span class="font-normal text-muted-foreground"
														>{strings.subscription.historicalDonationSuffix}</span
													>
												{:else}
													<span class="font-normal text-muted-foreground"
														>· {event.days ?? 0}
														{pluralDays(event.days ?? 0)} · {event.pricePerDay != null
															? `${event.pricePerDay} ${strings.subscription.perDaySuffix}`
															: strings.subscription.priceNotSpecified}</span
													>
												{/if}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{event.note || strings.subscription.donationFromAdminFallback}
											</p>
										</div>
										<time
											class="shrink-0 text-xs text-muted-foreground"
											datetime={String(event.createdAt)}>{formatDateTime(event.createdAt)}</time
										>
									</div>
								{/each}
							</div>
							<p class="mt-2 text-xs text-muted-foreground">
								{strings.subscription.donationPriceFootnote}
							</p>
						{/if}
					</CardContent>
				</Card>

				<Card class="border-border/60">
					<CardHeader class="flex flex-row items-center justify-between pb-3">
						<CardTitle class="text-base">{strings.subscription.historyCardTitle}</CardTitle>
						<Button variant="ghost" size="sm" onclick={() => (historyOpen = true)}
							>{strings.subscription.allBtn}</Button
						>
					</CardHeader>
					<CardContent>
						{#if data.events.length === 0}
							<div
								class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground"
							>
								{strings.subscription.historyEmpty}
							</div>
						{:else}
							<div class="space-y-1">
								{#each recentHistory as event (event.id)}
									<div
										class="flex items-start justify-between gap-3 border-b border-border/40 py-2 text-xs last:border-0"
									>
										<div class="min-w-0">
											<p class="flex items-center gap-1.5 font-medium">
												{#if event.type === 'donation' && event.source === 'ton'}
													<CryptoIcon symbol="ton" size={14} />
												{/if}
												{eventLabel(event)}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{event.note ||
													(event.source === 'manual'
														? strings.subscription.sourceAdminBadge
														: event.source)}
											</p>
										</div>
										<time
											class="shrink-0 text-xs text-muted-foreground"
											datetime={String(event.createdAt)}>{formatDateTime(event.createdAt)}</time
										>
									</div>
								{/each}
							</div>
						{/if}
					</CardContent>
				</Card>
			</div>

			<aside class="min-w-0 space-y-4">
				<Card class="border-border/60">
					<CardHeader class="pb-3"
						><CardTitle class="flex items-center gap-2 text-sm"
							><ShieldCheck class="h-4 w-4 text-emerald-500" />{strings.subscription
								.yourAccountsTitle}</CardTitle
						></CardHeader
					>
					<CardContent class="space-y-2 text-xs">
						<div class="flex items-center justify-between gap-2">
							<span class="flex items-center gap-1.5"
								><TelegramIcon class="h-3.5 w-3.5 text-sky-500" />Telegram</span
							>
							<span class="text-muted-foreground"
								>{data.telegram
									? '@' + (data.telegram.username ?? data.telegram.accountId)
									: strings.subscription.notLinkedLower}</span
							>
						</div>
						<div class="flex items-center justify-between gap-2">
							<span class="flex items-center gap-1.5"
								><DiscordIcon class="h-3.5 w-3.5 text-violet-500" />Discord</span
							>
							<span class="text-muted-foreground"
								>{data.discord
									? (data.discord.username ?? data.discord.accountId)
									: strings.subscription.notLinkedLower}</span
							>
						</div>
						<Button href={resolve('/profile')} variant="outline" size="sm" class="mt-1 w-full"
							>{strings.subscription.profileAndLinkingBtn}</Button
						>
					</CardContent>
				</Card>

				<Card class="border-border/60">
					<CardHeader class="pb-3"
						><CardTitle class="text-sm">{strings.subscription.ourChannelsTitle}</CardTitle
						></CardHeader
					>
					<CardContent class="space-y-2 text-xs">
						<a
							class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted"
							href="https://t.me/hedgehogincoverlord"
							target="_blank"
							rel="noreferrer"
							><span class="flex items-center gap-1.5"
								><TelegramIcon class="h-3.5 w-3.5 text-sky-500" />HEDGEHOG.INC</span
							><ArrowUpRight class="h-3 w-3 text-muted-foreground" /></a
						>
						<a
							class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted"
							href="https://t.me/Mushoku_Tensei_AudioBook"
							target="_blank"
							rel="noreferrer"
							><span class="flex items-center gap-1.5"
								><TelegramIcon class="h-3.5 w-3.5 text-sky-500" />Mushoku Tensei</span
							><ArrowUpRight class="h-3 w-3 text-muted-foreground" /></a
						>
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							class="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted"
							href={data.config.boostyBlogUrl}
							target="_blank"
							rel="noopener noreferrer"
							><span class="flex items-center gap-1.5"
								><Gift class="h-3.5 w-3.5 text-orange-500" />Boosty</span
							><ArrowUpRight class="h-3 w-3 text-muted-foreground" /></a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</CardContent>
				</Card>

				<Card class="border-border/60 bg-linear-to-br from-emerald-500/5 to-background">
					<CardContent class="space-y-2 p-4 text-xs">
						<p class="flex items-center gap-1.5 font-semibold">
							<MessageCircle class="h-4 w-4 text-emerald-500" />{strings.subscription.needHelpTitle}
						</p>
						<p class="text-muted-foreground">
							{strings.subscription.needHelpDesc}
						</p>
						<Button
							href="https://t.me/hedgehogincoverlord"
							target="_blank"
							rel="noreferrer"
							size="sm"
							class="w-full gap-1"
							>{strings.subscription.writeTelegramBtn}<ArrowUpRight class="h-3.5 w-3.5" /></Button
						>
					</CardContent>
				</Card>

				<p class="text-xs leading-relaxed text-muted-foreground">
					{strings.subscription.accountBindingUserFootnote}
				</p>
			</aside>
		</div>

		<BaseModal
			bind:open={donationsOpen}
			title={strings.subscription.allDonationsModalTitle}
			description={strings.subscription.allDonationsModalDesc}
			widthClass="sm:max-w-2xl"
		>
			<div class="space-y-4">
				<ListFilterBar
					bind:search={donationQuery}
					bind:period={donationPeriod}
					bind:source={donationSource}
					bind:sort={donationSort}
					searchPlaceholder={strings.subscription.donationsSearchPlaceholder}
					sourceOptions={donationSourceOptions}
					sortOptions={donationSortOptions}
					resultCount={filteredDonations.length}
					totalCount={donationEvents.length}
				/>
				<div class="max-h-[55vh] space-y-1 overflow-y-auto overscroll-contain">
					{#each filteredDonations as event (event.id)}
						<div
							class="flex items-start justify-between gap-3 border-b border-border/40 py-2 text-xs last:border-0"
						>
							<div class="min-w-0">
								<p class="flex items-center gap-1.5 font-medium">
									{#if event.source === 'ton'}
										<CryptoIcon symbol="ton" size={14} />
									{/if}
									{event.amountRub?.toLocaleString('ru-RU')} ₽
								</p>
								<p class="truncate text-xs text-muted-foreground">
									{event.note || strings.subscription.donationFallback}
								</p>
							</div>
							<time
								class="shrink-0 text-xs text-muted-foreground"
								datetime={String(event.createdAt)}>{formatDateTime(event.createdAt)}</time
							>
						</div>
					{:else}
						<p class="p-6 text-center text-sm text-muted-foreground">{strings.common.notFound}</p>
					{/each}
				</div>
			</div>
			{#snippet footer()}
				<Button variant="outline" onclick={() => (donationsOpen = false)}
					>{strings.common.close}</Button
				>
			{/snippet}
		</BaseModal>

		<BaseModal
			bind:open={historyOpen}
			title={strings.subscription.allHistoryModalTitle}
			description={strings.subscription.allHistoryModalDesc}
			widthClass="sm:max-w-2xl"
		>
			<div class="space-y-4">
				<ListFilterBar
					bind:search={historyQuery}
					bind:period={historyPeriod}
					bind:source={historySource}
					bind:sort={historySort}
					searchPlaceholder={strings.subscription.historySearchPlaceholder}
					sourceOptions={historySourceOptions}
					sortOptions={historySortOptions}
					resultCount={filteredHistory.length}
					totalCount={data.events.length}
				/>
				<div class="max-h-[55vh] space-y-1 overflow-y-auto overscroll-contain">
					{#each filteredHistory as event (event.id)}
						<div
							class="flex items-start justify-between gap-3 border-b border-border/40 py-2 text-xs last:border-0"
						>
							<div class="min-w-0">
								<p class="flex items-center gap-1.5 font-medium">
									{#if event.type === 'donation' && event.source === 'ton'}
										<CryptoIcon symbol="ton" size={14} />
									{/if}
									{eventLabel(event)}
								</p>
								<p class="truncate text-xs text-muted-foreground">
									{event.note ||
										(event.source === 'manual'
											? strings.subscription.sourceAdminBadge
											: event.source)}
								</p>
							</div>
							<time
								class="shrink-0 text-xs text-muted-foreground"
								datetime={String(event.createdAt)}>{formatDateTime(event.createdAt)}</time
							>
						</div>
					{:else}
						<p class="p-6 text-center text-sm text-muted-foreground">{strings.common.notFound}</p>
					{/each}
				</div>
			</div>
			{#snippet footer()}
				<Button variant="outline" onclick={() => (historyOpen = false)}
					>{strings.common.close}</Button
				>
			{/snippet}
		</BaseModal>
	{/if}
</div>
