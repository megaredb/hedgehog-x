<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import * as Card from '$lib/components/ui/card';
	import { formatRubAmount } from '$lib/donors/leaderboard';
	import { Crown, EyeOff, Heart, Lock, Medal, Settings, Trophy, UserRound } from '@lucide/svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const topThree = $derived(data.leaderboard.donors.slice(0, 3));
	const restDonors = $derived(data.leaderboard.donors.slice(3));
	const adminSettingsHref = `${resolve('/admin/site')}?tab=settings`;
	const monthPeriodHref = `${resolve('/donors')}?period=month`;
	const profilePrivacyHref = `${resolve('/profile')}#donor-privacy`;

	function donationWord(count: number): string {
		const mod10 = count % 10;
		const mod100 = count % 100;
		if (mod100 >= 11 && mod100 <= 14) return 'донатов';
		if (mod10 === 1) return 'донат';
		if (mod10 >= 2 && mod10 <= 4) return 'доната';
		return 'донатов';
	}

	function medalAccent(rank: number): string {
		if (rank === 1) return 'border-amber-400/50 bg-amber-500/15 text-amber-500';
		if (rank === 2) return 'border-slate-400/45 bg-slate-400/15 text-slate-400';
		return 'border-orange-400/45 bg-orange-500/15 text-orange-400';
	}

	function podiumOrderClass(rank: number): string {
		if (rank === 1) return 'sm:order-2';
		if (rank === 2) return 'sm:order-1';
		return 'sm:order-3';
	}

	function podiumPedestalClass(rank: number): string {
		if (rank === 1)
			return 'h-16 bg-linear-to-b from-amber-400/25 to-amber-500/5 border-amber-400/35 text-amber-500';
		if (rank === 2)
			return 'h-10 bg-linear-to-b from-slate-400/20 to-slate-400/5 border-slate-400/30 text-slate-400';
		return 'h-6 bg-linear-to-b from-orange-400/20 to-orange-500/5 border-orange-400/30 text-orange-400';
	}
</script>

<svelte:head>
	<title>{pageTitle('Топ донатеров')}</title>
	<meta
		name="description"
		content="Слушатели, которые поддерживают озвучку аудиокниг HEDGEHOG.INC."
	/>
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	{#if !data.donorsPageEnabled && data.isAdmin}
		<div
			class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300"
		>
			<div class="flex items-center gap-2">
				<EyeOff class="h-4 w-4 shrink-0" />
				<span>
					<strong>Режим предпросмотра для администратора:</strong> страница «Топ донатеров» сейчас скрыта
					от обычных пользователей (отдаёт 404).
				</span>
			</div>
			<a href={adminSettingsHref} class="font-semibold underline"> Настроить видимость </a>
		</div>
	{/if}

	<div class="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div class="flex items-center gap-3">
			<div
				class="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 shadow-sm"
			>
				<Trophy class="h-5 w-5" />
			</div>
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Топ донатеров</h1>
				<p class="text-xs text-muted-foreground sm:text-sm">
					Спасибо всем, кто помогает озвучке выходить чаще и оставаться бесплатной.
				</p>
			</div>
		</div>

		<Button href={resolve('/support')} size="sm" class="gap-1.5 self-start rounded-xl sm:self-auto">
			<Heart class="h-4 w-4" />
			<span>Поддержать проект</span>
		</Button>
	</div>

	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<div class="inline-flex rounded-xl border border-border/60 bg-muted/30 p-1">
			<a
				href={resolve('/donors')}
				class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition {data.period === 'all'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				За всё время
			</a>
			<a
				href={monthPeriodHref}
				class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition {data.period === 'month'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				За 30 дней
			</a>
		</div>

		{#if data.myPrivacy}
			<a
				href={profilePrivacyHref}
				class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
			>
				<Settings class="h-3.5 w-3.5" />
				<span>
					Приватность: {data.myPrivacy.showInDonorsList ? 'вы в списке' : 'скрыт из списка'},
					{data.myPrivacy.showDonationAmount ? 'сумма видна' : 'сумма скрыта'}
				</span>
			</a>
		{/if}
	</div>

	{#if data.leaderboard.donors.length === 0}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center"
		>
			<div
				class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground"
			>
				<Trophy class="h-7 w-7" />
			</div>
			<h2 class="text-lg font-semibold text-foreground">
				{data.period === 'month'
					? 'За последние 30 дней пока нет публичных донатов'
					: 'Список донатеров пока пуст'}
			</h2>
			<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
				Станьте первым, кто поддержит проект — каждый вклад помогает выходу новых глав.
			</p>
			<Button href={resolve('/support')} class="mt-6 gap-2">
				<Heart class="h-4 w-4" />
				<span>Поддержать</span>
			</Button>
		</div>
	{:else}
		<!-- Top 3 stepped podium: 2nd left, 1st center (highest), 3rd right (lowest) -->
		<div
			class="mb-8 grid items-end gap-4 {topThree.length === 1
				? 'mx-auto max-w-xs grid-cols-1'
				: topThree.length === 2
					? 'mx-auto max-w-2xl sm:grid-cols-2'
					: 'sm:grid-cols-3'}"
		>
			{#each topThree as donor (donor.entryId)}
				<div class="flex flex-col {podiumOrderClass(donor.rank)}">
					<Card.Root
						class="relative overflow-hidden rounded-b-none border-b-0 border-border/60 bg-card/80 transition hover:border-border hover:shadow-md {donor.rank ===
						1
							? 'ring-1 ring-amber-400/40'
							: ''}"
					>
						<Card.Content
							class="flex flex-col items-center text-center {donor.rank === 1
								? 'p-6'
								: 'p-4 sm:p-5'}"
						>
							<div
								class="mb-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold {medalAccent(
									donor.rank
								)}"
							>
								{#if donor.rank === 1}
									<Crown class="h-3.5 w-3.5" />
								{:else}
									<Medal class="h-3.5 w-3.5" />
								{/if}
								<span>#{donor.rank}</span>
							</div>

							<div class="relative mb-3">
								<div
									class="flex items-center justify-center overflow-hidden rounded-full border border-border/60 bg-muted/60 text-muted-foreground shadow-sm {donor.rank ===
									1
										? 'h-20 w-20 ring-2 ring-amber-400/50'
										: 'h-15 w-15'}"
								>
									{#if donor.avatar}
										<img
											src={donor.avatar}
											alt={donor.displayName}
											class="h-full w-full object-cover"
											loading="lazy"
										/>
									{:else}
										<UserRound class={donor.rank === 1 ? 'h-8 w-8' : 'h-6 w-6'} />
									{/if}
								</div>
								{#if donor.isLifetime}
									<span
										class="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-amber-950 ring-2 ring-background"
										title="Бессрочная подписка"
									>
										∞
									</span>
								{/if}
							</div>

							<p class="max-w-full truncate text-base font-bold text-foreground">
								{donor.displayName}
							</p>
							<p class="mt-0.5 text-xs text-muted-foreground">
								{donor.donationsCount}
								{donationWord(donor.donationsCount)}
							</p>

							<div class="mt-3">
								{#if donor.amountRub !== null}
									<Badge variant="secondary" class="font-mono text-xs font-bold">
										{formatRubAmount(donor.amountRub)}
									</Badge>
								{:else}
									<span
										class="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground"
									>
										<Lock class="h-3 w-3" />
										Сумма скрыта
									</span>
								{/if}
							</div>
						</Card.Content>
					</Card.Root>
					<div
						class="hidden items-center justify-center rounded-b-2xl border border-t font-mono text-xs font-extrabold sm:flex {podiumPedestalClass(
							donor.rank
						)}"
						aria-hidden="true"
					>
						{donor.rank} место
					</div>
				</div>
			{/each}
		</div>

		<!-- Remaining ranked list -->
		{#if restDonors.length > 0}
			<Card.Root class="overflow-hidden border-border/60 bg-card/60">
				<div class="divide-y divide-border/50">
					{#each restDonors as donor (donor.entryId)}
						<div class="flex items-center justify-between gap-3 px-4 py-3">
							<div class="flex min-w-0 items-center gap-3">
								<span
									class="w-7 shrink-0 text-center font-mono text-xs font-bold text-muted-foreground"
								>
									#{donor.rank}
								</span>
								<div
									class="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-muted/60 text-muted-foreground"
								>
									{#if donor.avatar}
										<img
											src={donor.avatar}
											alt={donor.displayName}
											class="h-full w-full object-cover"
											loading="lazy"
										/>
									{:else}
										<UserRound class="h-4 w-4" />
									{/if}
								</div>
								<div class="min-w-0">
									<div class="flex items-center gap-1.5">
										<p class="truncate text-sm font-semibold text-foreground">
											{donor.displayName}
										</p>
										{#if donor.isLifetime}
											<Crown class="h-3.5 w-3.5 shrink-0 text-amber-400" />
										{/if}
									</div>
									<p class="text-[11px] text-muted-foreground">
										{donor.donationsCount}
										{donationWord(donor.donationsCount)}
									</p>
								</div>
							</div>

							<div class="shrink-0 text-right">
								{#if donor.amountRub !== null}
									<span class="font-mono text-sm font-bold text-foreground">
										{formatRubAmount(donor.amountRub)}
									</span>
								{:else}
									<span class="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
										<Lock class="h-3 w-3" />
										Скрыто
									</span>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</Card.Root>
		{/if}

		{#if data.leaderboardLimit !== null && data.leaderboard.donors.length >= data.leaderboardLimit}
			<p class="mt-4 text-center text-xs text-muted-foreground">
				Показаны первые {data.leaderboardLimit} мест. Остальные участники скрыты настройкой лимита.
			</p>
		{/if}

		{#if data.leaderboard.hiddenDonorsCount > 0}
			<p class="mt-4 text-center text-xs text-muted-foreground">
				Ещё {data.leaderboard.hiddenDonorsCount} поддержавших предпочли не отображаться в публичном списке.
			</p>
		{/if}
	{/if}
</div>
