<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import {
		ArrowUpRight,
		CheckCircle2,
		Gift,
		Heart,
		Infinity as InfinityIcon,
		Lock,
		RefreshCw
	} from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { DiscordIcon, TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';
	import { formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { pluralDays } from '$lib/entities/subscription';
	import {
		latestSourceCheck,
		subscriptionStatusText,
		subscriptionStatusTitle,
		type SubscriptionDonationsView,
		type SubscriptionSummaryView
	} from './subscriptionView';

	interface Props {
		summary: SubscriptionSummaryView;
		lastExpiresAt: Date | string | null;
		balanceRub: number;
		price: number;
		donations: SubscriptionDonationsView;
		boostyBlogUrl: string;
	}

	let { summary, lastExpiresAt, balanceRub, price, donations, boostyBlogUrl }: Props = $props();

	let checking = $state(false);

	const checkedAt = $derived(latestSourceCheck(summary));
	const statusTitle = $derived(subscriptionStatusTitle(summary));
	const statusText = $derived(subscriptionStatusText(summary, lastExpiresAt));
</script>

{#if summary.blocked}
	<div
		class="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
	>
		<Lock class="mt-0.5 h-4 w-4 shrink-0" />
		{summary.blockedReason || strings.subscription.blockedFallback}
	</div>
{/if}

<Card class="overflow-hidden border-border/60 py-0">
	<CardContent class="p-4 sm:p-6">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
			<div class="min-w-0">
				<div
					class="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase"
				>
					<span
						class="h-1.5 w-1.5 rounded-full {summary.active
							? 'bg-success-500'
							: 'bg-muted-foreground'}"
					></span>
					{strings.subscription.statusLabel}
					<span
						class="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold tracking-normal text-foreground normal-case sm:hidden"
					>
						{#if summary.blocked || summary.revoked}<Lock class="h-4 w-4 text-muted-foreground" />
						{:else if summary.isLifetime}<InfinityIcon class="h-4 w-4 text-warning-500" />
						{:else if summary.active}<CheckCircle2 class="h-4 w-4 text-success-500" />
						{:else}<Lock class="h-4 w-4 text-muted-foreground" />{/if}
						{#if summary.daysLeft != null}
							<span>{summary.daysLeft} {pluralDays(summary.daysLeft)}</span>
						{/if}
					</span>
				</div>
				<h2 class="type-section-title mt-2 flex flex-wrap items-center gap-2">
					{statusTitle}
					{#if summary.isLifetime && !summary.blocked && !summary.revoked}<InfinityIcon
							class="h-6 w-6 text-warning-500"
						/>{/if}
				</h2>
				<p class="mt-1 max-w-xl text-sm text-muted-foreground">{statusText}</p>
				{#if !summary.active && balanceRub > 0 && balanceRub < price}
					<div
						class="mt-3 rounded-lg border border-warning-500/30 bg-warning-500/10 px-3 py-2 text-xs text-warning-900 dark:text-warning-100"
					>
						{strings.subscription.needForNextDayPrefix} <strong>{price} ₽</strong>{strings
							.subscription.needForNextDayMissing}
						<strong>{(price - balanceRub).toLocaleString('ru-RU')} ₽</strong>.
					</div>
				{/if}
				<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
					<span
						>{strings.subscription.balanceLabel}
						<strong class="text-foreground">{balanceRub.toLocaleString('ru-RU')} ₽</strong></span
					>
					<span
						>{strings.subscription.donatedLabel}
						<strong class="text-foreground">{donations.totalRub.toLocaleString('ru-RU')} ₽</strong
						></span
					>
					<span
						>{strings.subscription.donationsCountLabel}
						<strong class="text-foreground">{donations.donationsCount}</strong></span
					>
					{#if donations.lastDonationAt}<span
							>{strings.subscription.lastDonationLabel}
							<strong class="text-foreground"
								>{formatMoscowDateTime(donations.lastDonationAt)}</strong
							></span
						>{/if}
				</div>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#if summary.telegramActive}<Badge variant="outline" class="gap-1 text-xs"
							><TelegramIcon class="h-3 w-3" decorative />Boosty · Telegram</Badge
						>{/if}
					{#if summary.discordActive}<Badge variant="outline" class="gap-1 text-xs"
							><DiscordIcon class="h-3 w-3" decorative />Boosty · Discord</Badge
						>{/if}
					{#if summary.expiresAt}<Badge variant="outline" class="gap-1 text-xs"
							><Gift class="h-3 w-3" />{strings.subscription.sourceAdminBadge}</Badge
						>{/if}
					{#if summary.isLifetime}<Badge variant="outline" class="gap-1 text-xs"
							><InfinityIcon class="h-3 w-3" />{strings.subscription.sourceLifetimeBadge}</Badge
						>{/if}
					{#if !summary.boostyActive && !summary.expiresAt && !summary.isLifetime}<Badge
							variant="outline"
							class="gap-1 text-xs">{strings.subscription.noActiveSourcesBadge}</Badge
						>{/if}
				</div>
			</div>
			<div class="hidden shrink-0 flex-col items-start gap-2 sm:flex sm:items-end">
				<div
					class="flex h-20 w-20 items-center justify-center rounded-full border bg-background/70 shadow-xs"
				>
					{#if summary.blocked || summary.revoked}<Lock class="h-8 w-8 text-muted-foreground" />
					{:else if summary.isLifetime}<InfinityIcon class="h-8 w-8 text-warning-500" />
					{:else if summary.active}<CheckCircle2 class="h-8 w-8 text-success-500" />
					{:else}<Lock class="h-8 w-8 text-muted-foreground" />{/if}
				</div>
				{#if summary.daysLeft != null}<span class="text-xs font-semibold"
						>{summary.daysLeft} {pluralDays(summary.daysLeft)}</span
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
					{checking ? strings.subscription.checkingEllipsis : strings.subscription.checkStatusBtn}
				</Button>
			</form>
			<Button
				href={boostyBlogUrl}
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
					? strings.subscription.checkedAtLabel(formatMoscowDateTime(checkedAt))
					: strings.subscription.neverCheckedLabel}
			</span>
		</div>
	</CardContent>
</Card>
