<script lang="ts">
	import {
		ArrowUpRight,
		CheckCircle2,
		Gift,
		Heart,
		Lock,
		RefreshCw,
		TriangleAlert
	} from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { DiscordIcon, TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { pluralDays } from '$lib/entities/subscription';
	import { strings } from '$lib/shared/constants';
	import { formatStatNumber } from '$lib/shared/lib/utils';

	/** Карточка статуса подписки по SubscriptionPage; данные демонстрационные. */
	type SubscriptionState = 'active' | 'expiring' | 'expired' | 'loading' | 'error';

	let { state = 'active' }: { state?: SubscriptionState } = $props();

	const dotClass = $derived(
		state === 'active'
			? 'bg-success-500'
			: state === 'expiring'
				? 'bg-warning-500'
				: state === 'error'
					? 'bg-destructive'
					: 'bg-muted-foreground'
	);

	const title = $derived(
		state === 'active' || state === 'expiring'
			? strings.subscription.statusActive
			: state === 'expired'
				? strings.subscription.statusInactive
				: state === 'error'
					? 'Статус недоступен'
					: ''
	);

	const statusText = $derived.by(() => {
		if (state === 'active') {
			return (
				strings.subscription.statusAdminUntil('31 декабря 2026') +
				strings.subscription.statusDaysLeftSuffix(24, pluralDays(24))
			);
		}
		if (state === 'expiring') {
			return (
				strings.subscription.statusAdminUntil('2 января 2027') +
				strings.subscription.statusDaysLeftSuffix(2, pluralDays(2))
			);
		}
		if (state === 'expired') {
			return strings.subscription.statusExpiredAt('20 декабря 2026, 03:00');
		}
		if (state === 'error') return 'Не удалось получить данные подписки.';
		return '';
	});

	const daysLeft = $derived(state === 'active' ? 24 : state === 'expiring' ? 2 : null);
	const hasData = $derived(state === 'active' || state === 'expiring' || state === 'expired');
	const balanceRub = $derived(state === 'expired' ? 120 : 350);
	const donatedRub = $derived(state === 'expired' ? 900 : 1200);
	const donationsCount = $derived(state === 'expired' ? 3 : 4);
	const lastDonationAt = $derived(state === 'expired' ? '28.11.2026, 19:05' : '12.12.2026, 14:30');
	const checkedAt = $derived(
		state === 'error'
			? strings.subscription.neverCheckedLabel
			: strings.subscription.checkedAtLabel('24.12.2026, 03:20')
	);
</script>

<div class="subscription-case" data-sub-state={state} inert>
	<Card
		class="overflow-hidden border-border/60 py-0 {state === 'error' ? 'border-destructive/40' : ''}"
	>
		<CardContent class="p-4 sm:p-6">
			{#if state === 'loading'}
				<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
					<div class="min-w-0 flex-1 space-y-2">
						<Skeleton class="h-3 w-40" />
						<Skeleton class="h-7 w-56 max-w-full" />
						<Skeleton class="h-4 w-full max-w-xl" />
						<div class="flex flex-wrap gap-4 pt-1">
							<Skeleton class="h-3 w-24" />
							<Skeleton class="h-3 w-28" />
							<Skeleton class="h-3 w-20" />
						</div>
						<div class="flex flex-wrap gap-1.5 pt-1">
							<Skeleton class="h-5 w-36 rounded-4xl" />
							<Skeleton class="h-5 w-28 rounded-4xl" />
						</div>
					</div>
					<Skeleton class="hidden h-20 w-20 shrink-0 rounded-full sm:block" />
				</div>
				<div
					class="mt-3 flex flex-wrap items-center gap-2 border-t border-border/50 pt-3 sm:mt-4 sm:pt-4"
				>
					<Button type="button" variant="outline" size="sm" disabled class="gap-1">
						<RefreshCw class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
						{strings.subscription.checkingEllipsis}
					</Button>
					<Skeleton class="h-8 w-40 rounded-md" />
					<Skeleton class="ml-auto h-3 w-40" />
				</div>
			{:else}
				<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
					<div class="min-w-0">
						<div
							class="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase"
						>
							<span class="h-1.5 w-1.5 rounded-full {dotClass}"></span>
							{strings.subscription.statusLabel}
							<span
								class="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold tracking-normal text-foreground normal-case sm:hidden"
							>
								{#if state === 'active'}
									<CheckCircle2 class="h-4 w-4 text-success-500" aria-hidden="true" />
								{:else if state === 'expiring'}
									<TriangleAlert class="h-4 w-4 text-warning-500" aria-hidden="true" />
								{:else}
									<Lock class="h-4 w-4 text-muted-foreground" aria-hidden="true" />
								{/if}
								{#if daysLeft != null}
									<span>{daysLeft} {pluralDays(daysLeft)}</span>
								{/if}
							</span>
						</div>
						<h2 class="type-section-title mt-2 flex flex-wrap items-center gap-2">
							{title}
						</h2>
						<p class="mt-1 max-w-xl text-sm text-muted-foreground">{statusText}</p>

						{#if state === 'expiring'}
							<div
								class="mt-3 flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-3 text-xs text-warning-900 dark:text-warning-100"
								role="status"
							>
								<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
								<span>
									Подписка заканчивается через 2 дня. Продлите её на Boosty или попросите
									администратора начислить дни, чтобы не потерять доступ.
								</span>
							</div>
						{/if}

						{#if state === 'error'}
							<div
								class="mt-3 flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
								role="alert"
							>
								<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
								<span>
									Не удалось проверить статус подписки. Проверьте подключение к сети и попробуйте
									ещё раз.
								</span>
							</div>
						{/if}

						{#if hasData}
							<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
								<span>
									{strings.subscription.balanceLabel}
									<strong class="text-foreground">{formatStatNumber(balanceRub, 0)} ₽</strong>
								</span>
								<span>
									{strings.subscription.donatedLabel}
									<strong class="text-foreground">{formatStatNumber(donatedRub, 0)} ₽</strong>
								</span>
								<span>
									{strings.subscription.donationsCountLabel}
									<strong class="text-foreground">{donationsCount}</strong>
								</span>
								<span>
									{strings.subscription.lastDonationLabel}
									<strong class="text-foreground">{lastDonationAt}</strong>
								</span>
							</div>
							<div class="mt-3 flex flex-wrap gap-1.5">
								{#if state !== 'expired'}
									<Badge variant="outline" class="gap-1 text-xs">
										<TelegramIcon class="h-3 w-3" decorative />Boosty · Telegram
									</Badge>
									<Badge variant="outline" class="gap-1 text-xs">
										<DiscordIcon class="h-3 w-3" decorative />Boosty · Discord
									</Badge>
									<Badge variant="outline" class="gap-1 text-xs">
										<Gift class="h-3 w-3" aria-hidden="true" />{strings.subscription
											.sourceAdminBadge}
									</Badge>
								{:else}
									<Badge variant="outline" class="gap-1 text-xs">
										{strings.subscription.noActiveSourcesBadge}
									</Badge>
								{/if}
							</div>
						{/if}
					</div>

					<div class="hidden shrink-0 flex-col items-start gap-2 sm:flex sm:items-end">
						<div
							class="flex h-20 w-20 items-center justify-center rounded-full border bg-background/70 shadow-xs"
						>
							{#if state === 'active'}
								<CheckCircle2 class="h-8 w-8 text-success-500" aria-hidden="true" />
							{:else if state === 'expiring'}
								<TriangleAlert class="h-8 w-8 text-warning-500" aria-hidden="true" />
							{:else}
								<Lock class="h-8 w-8 text-muted-foreground" aria-hidden="true" />
							{/if}
						</div>
						{#if daysLeft != null}
							<span class="text-xs font-semibold">{daysLeft} {pluralDays(daysLeft)}</span>
						{/if}
					</div>
				</div>

				<div
					class="mt-3 flex flex-wrap items-center gap-2 border-t border-border/50 pt-3 sm:mt-4 sm:pt-4"
				>
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="gap-1 max-sm:px-2 max-sm:text-xs"
					>
						<RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
						{strings.subscription.checkStatusBtn}
					</Button>
					<Button type="button" size="sm" class="gap-1 max-sm:px-2 max-sm:text-xs">
						{strings.subscription.subscribeBoostyBtn}
						<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
					</Button>
					<Button type="button" variant="ghost" size="sm" class="gap-1 max-sm:px-2 max-sm:text-xs">
						{strings.subscription.supportProjectBtn}
						<Heart class="h-3.5 w-3.5" aria-hidden="true" />
					</Button>
					<span class="ml-auto text-xs text-muted-foreground">{checkedAt}</span>
				</div>
			{/if}
		</CardContent>
	</Card>
</div>

<style>
	.subscription-case {
		width: 100%;
	}
</style>
