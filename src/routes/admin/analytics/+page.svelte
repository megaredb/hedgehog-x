<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/constants/brand';
	import strings from '$lib/constants/strings';
	import adminStrings from '$lib/constants/strings-admin';
	import {
		Card,
		CardHeader,
		CardTitle,
		CardDescription,
		CardContent
	} from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import ListFilterBar from '$lib/components/common/ListFilterBar.svelte';
	import { pluralRu } from '$lib/utils/plural';
	import { formatListeningDuration } from '$lib/analytics/stats';
	import { formatDecimalHours, formatStatNumber } from '$lib/utils/format';
	import {
		Clock,
		Headphones,
		Users,
		Activity,
		BookOpen,
		Disc3,
		BarChart3,
		Radio,
		ExternalLink,
		Wallet,
		Heart
	} from '@lucide/svelte';

	let { data } = $props();
	let donationsOpen = $state(false);
	let donationSearch = $state('');
	let donationSort = $state('new');
	let donationPeriod = $state('all');
	let donationSource = $state('all');

	const donationSortOptions = [
		{ value: 'new', label: adminStrings.analyticsSortNew },
		{ value: 'old', label: adminStrings.analyticsSortOld },
		{ value: 'amount_desc', label: adminStrings.analyticsSortAmountDesc },
		{ value: 'amount_asc', label: adminStrings.analyticsSortAmountAsc }
	];
	const donationSourceOptions = [
		{ value: 'all', label: adminStrings.analyticsSourceAll },
		{ value: 'sber', label: adminStrings.analyticsSourceSber },
		{ value: 'manual', label: adminStrings.analyticsSourceManual },
		{ value: 'boosty', label: adminStrings.analyticsSourceBoosty },
		{ value: 'ton', label: adminStrings.analyticsSourceTon }
	];

	const recentDonations = $derived(data.revenue.recent.slice(0, 10));
	const filteredDonations = $derived.by(() => {
		const query = donationSearch.trim().toLowerCase();
		const cutoff = donationPeriod === 'all' ? null : Date.now() - Number(donationPeriod) * 86400000;
		return data.revenue.recent
			.filter((donation) => {
				const created = new Date(donation.createdAt).getTime();
				if (cutoff != null && created < cutoff) return false;
				if (donationSource !== 'all' && donation.source !== donationSource) return false;
				if (!query) return true;
				return [donation.userName, donation.userId, donation.note]
					.filter(Boolean)
					.some((value) => String(value).toLowerCase().includes(query));
			})
			.sort((a, b) => {
				if (donationSort === 'old')
					return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
				if (donationSort === 'amount_desc') return b.amountRub - a.amountRub;
				if (donationSort === 'amount_asc') return a.amountRub - b.amountRub;
				return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
			});
	});

	function formatMoney(value: number): string {
		return Number(value || 0).toLocaleString('ru-RU');
	}

	function donationWord(value: number): string {
		return pluralRu(
			value,
			adminStrings.analyticsDonationWords.one,
			adminStrings.analyticsDonationWords.few,
			adminStrings.analyticsDonationWords.many
		);
	}

	function formatDateTime(value: Date | string | null | undefined): string {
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

	const avgSecondsPerSession = $derived(
		data.summary.totalSessions > 0
			? Math.round(data.summary.totalSeconds / data.summary.totalSessions)
			: 0
	);
	const avgSessionFormatted = $derived(formatListeningDuration(avgSecondsPerSession).formatted);

	// For small libraries the daily activity is more readable in minutes. Switch
	// the whole chart to hours only when there is at least an hour of listening.
	const useMinutes = $derived(data.summary.totalSeconds < 3600);
	const chartUnit = $derived(
		useMinutes ? adminStrings.analyticsChartMinUnit : adminStrings.analyticsChartHourUnit
	);
	const chartRows = $derived(
		data.dailyBreakdown.map(
			(day: { date: string; minutes: number; hours: number; sessionsCount: number }) => ({
				...day,
				value: useMinutes ? day.minutes : day.hours
			})
		)
	);
	const maxDailyValue = $derived(
		chartRows.length > 0
			? Math.max(...chartRows.map((day: { value: number }) => day.value), useMinutes ? 1 : 0.1)
			: 1
	);
	let hoveredDayDate = $state<string | null>(null);
	const activeDay = $derived.by(() => {
		if (hoveredDayDate) {
			const match = chartRows.find((d) => d.date === hoveredDayDate);
			if (match) return match;
		}
		for (let i = chartRows.length - 1; i >= 0; i--) {
			if (chartRows[i].value > 0) return chartRows[i];
		}
		return chartRows[chartRows.length - 1] ?? null;
	});

	const summaryCards = $derived([
		{
			label: adminStrings.analyticsTotalTimeLabel,
			value: `${formatDecimalHours(data.summary.totalSeconds)}${adminStrings.analyticsHoursSuffix}`,
			subtext: data.summary.formattedTotalTime,
			icon: Clock,
			color: 'text-blue-500'
		},
		{
			label: adminStrings.analyticsTotalSessionsLabel,
			value: data.summary.totalSessions.toLocaleString('ru-RU'),
			subtext: adminStrings.analyticsSuccessSessionsSub,
			icon: Headphones,
			color: 'text-emerald-500'
		},
		{
			label: adminStrings.analyticsUniqueListenersLabel,
			value: data.summary.uniqueListeners.toLocaleString('ru-RU'),
			subtext: adminStrings.analyticsRegisteredSub,
			icon: Users,
			color: 'text-purple-500'
		},
		{
			label: adminStrings.analyticsAvgSessionLabel,
			value: avgSessionFormatted,
			subtext: adminStrings.analyticsPerListenSub,
			icon: Activity,
			color: 'text-amber-500'
		},
		{
			label: adminStrings.analyticsLikesLabel,
			value: data.summary.likes.toLocaleString('ru-RU'),
			subtext: adminStrings.analyticsLikesSub,
			icon: Heart,
			color: 'text-rose-500'
		},
		{
			label: adminStrings.analyticsRevenueLabel,
			value: `${formatMoney(data.revenue.totalRub)} ₽`,
			subtext: `${adminStrings.analyticsLast30DaysPrefix}${formatMoney(data.revenue.last30Rub)} ₽`,
			icon: Wallet,
			color: 'text-emerald-500'
		}
	]);
</script>

<svelte:head><title>{adminTitle(adminStrings.analyticsTitle)}</title></svelte:head>

<div class="space-y-8">
	<!-- Page Header -->
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{adminStrings.analyticsTitle}</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				{adminStrings.analyticsSubtitle}
			</p>
		</div>

		<div class="flex items-center gap-2">
			{#if data.isUmamiConfigured}
				<Badge variant="secondary" class="border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
					<Radio class="mr-1.5 h-3.5 w-3.5 animate-pulse" />
					{adminStrings.analyticsUmamiActive}
				</Badge>
				{#if data.umamiHost}
					<a
						href={data.umamiHost}
						target="_blank"
						rel="external noopener noreferrer"
						class="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
					>
						{adminStrings.analyticsUmamiPanel}
						<ExternalLink class="h-3 w-3" />
					</a>
				{/if}
			{:else}
				<Badge variant="outline" class="border-amber-500/30 bg-amber-500/10 text-amber-500">
					{adminStrings.analyticsUmamiNotConfigured}
				</Badge>
			{/if}
		</div>
	</div>

	<!-- Summary Cards -->
	<div class="grid grid-cols-2 gap-4 lg:grid-cols-6">
		{#each summaryCards as item (item.label)}
			{@const Icon = item.icon}
			<Card class="border-border/50">
				<CardContent class="p-4 sm:p-5">
					<div class="flex items-center justify-between">
						<p class="text-xs font-medium text-muted-foreground">{item.label}</p>
						<div class="rounded-xl bg-muted/60 p-2 {item.color}">
							<Icon class="h-4 w-4" />
						</div>
					</div>
					<p class="mt-2 text-2xl font-bold tracking-tight">{item.value}</p>
					<p class="mt-1 text-xs text-muted-foreground">{item.subtext}</p>
				</CardContent>
			</Card>
		{/each}
	</div>

	<!-- Revenue -->
	<Card class="border-border/50">
		<CardHeader class="flex flex-row items-start justify-between gap-3">
			<div>
				<CardTitle class="flex items-center gap-2 text-base">
					<Wallet class="h-4 w-4 text-emerald-500" />
					{adminStrings.analyticsManualRevenueTitle}
				</CardTitle>
				<CardDescription>{adminStrings.analyticsManualRevenueDesc}</CardDescription>
			</div>
			<div class="flex items-center gap-2">
				<Badge variant="outline"
					>{data.revenue.donationsCount} {donationWord(data.revenue.donationsCount)}</Badge
				>
				<Button variant="outline" size="sm" onclick={() => (donationsOpen = true)}
					>{adminStrings.analyticsAllDonationsBtn}</Button
				>
			</div>
		</CardHeader>
		<CardContent class="space-y-4">
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.analyticsTotalLabel}
					</p>
					<p class="mt-1 text-xl font-bold">{formatMoney(data.revenue.totalRub)} ₽</p>
				</div>
				<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.analytics30DaysLabel}
					</p>
					<p class="mt-1 text-xl font-bold">{formatMoney(data.revenue.last30Rub)} ₽</p>
					<p class="text-[10px] text-muted-foreground">
						{data.revenue.last30Count}
						{donationWord(data.revenue.last30Count)}
					</p>
				</div>
				<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.analyticsDonorsLabel}
					</p>
					<p class="mt-1 text-xl font-bold">{data.revenue.donors}</p>
				</div>
				<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.analyticsAvgDonationLabel}
					</p>
					<p class="mt-1 text-xl font-bold">
						{data.revenue.donationsCount > 0
							? formatMoney(Math.round(data.revenue.totalRub / data.revenue.donationsCount))
							: '0'} ₽
					</p>
				</div>
			</div>
			{#if data.revenue.recent.length === 0}
				<div class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
					{adminStrings.analyticsNoManualDonations}
				</div>
			{:else}
				<div class="overflow-hidden rounded-lg border border-border/60">
					<div
						class="grid grid-cols-[1fr_auto] gap-2 border-b bg-muted/40 px-3 py-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase sm:grid-cols-[1.5fr_1fr_1fr_auto]"
					>
						<span>{adminStrings.analyticsUserCol}</span><span class="hidden sm:block"
							>{adminStrings.analyticsAmountCol}</span
						><span class="hidden sm:block">{adminStrings.analyticsDayPriceCol}</span><span
							>{adminStrings.analyticsWhenCol}</span
						>
					</div>
					{#each recentDonations as donation (donation.id)}
						<div
							class="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-border/40 px-3 py-2 text-xs last:border-0 sm:grid-cols-[1.5fr_1fr_1fr_auto]"
						>
							<div class="min-w-0">
								<p class="truncate font-medium">
									{donation.userName || donation.userId || adminStrings.analyticsDeletedDonor}
								</p>
								<p class="truncate text-[10px] text-muted-foreground">
									{donation.note ||
										(donation.days != null
											? `${donation.days} ${pluralRu(donation.days, ...adminStrings.analyticsDayForms)}`
											: '')}
								</p>
							</div>
							<span class="hidden font-semibold sm:block">{formatMoney(donation.amountRub)} ₽</span>
							<span class="hidden text-muted-foreground sm:block"
								>{donation.pricePerDay != null
									? donation.pricePerDay + adminStrings.analyticsPerDayUnit
									: '—'}</span
							>
							<time
								class="text-right text-[10px] text-muted-foreground"
								datetime={String(donation.createdAt)}>{formatDateTime(donation.createdAt)}</time
							>
						</div>
					{/each}
				</div>
			{/if}
			<p class="text-[10px] text-muted-foreground">
				{adminStrings.analyticsManualDonationNote}
			</p>
		</CardContent>
	</Card>

	<!-- Trend Chart / Activity -->
	<Card class="border-border/50">
		<CardHeader>
			<CardTitle class="flex items-center gap-2 text-base">
				<BarChart3 class="h-4 w-4 text-primary" />
				{adminStrings.analyticsDailyActivityTitle}
			</CardTitle>
			<CardDescription>
				{adminStrings.analyticsDailyActivityPrefix}{useMinutes
					? adminStrings.analyticsDailyActivityMinutes
					: adminStrings.analyticsDailyActivityHours}{adminStrings.analyticsDailyActivitySuffix}
			</CardDescription>
		</CardHeader>
		<CardContent>
			{#if data.dailyBreakdown.length === 0}
				<div class="flex flex-col items-center justify-center py-12 text-center">
					<div class="rounded-full bg-muted/50 p-4 text-muted-foreground">
						<BarChart3 class="h-8 w-8" />
					</div>
					<p class="mt-3 text-sm font-medium">{adminStrings.analyticsNoStatsYet}</p>
					<p class="mt-1 text-xs text-muted-foreground">
						{adminStrings.analyticsNoStatsHint}
					</p>
				</div>
			{:else}
				<div class="space-y-3">
					{#if activeDay}
						<div
							class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-xs"
						>
							<span class="font-mono font-semibold text-foreground">{activeDay.date}</span>
							<div class="flex items-center gap-3 text-muted-foreground">
								<span>
									{adminStrings.analyticsListenedPrefix}<strong class="text-foreground"
										>{formatStatNumber(activeDay.value)} {chartUnit}</strong
									>
								</span>
								<span>
									{adminStrings.analyticsSessionsPrefix}<strong class="text-foreground"
										>{activeDay.sessionsCount}</strong
									>
								</span>
							</div>
						</div>
					{/if}
					<div class="flex h-48 items-end gap-1 overflow-x-auto pt-2 pb-2 sm:gap-1.5">
						{#each chartRows as day (day.date)}
							{@const heightPercent =
								day.value > 0 ? Math.max(4, Math.round((day.value / maxDailyValue) * 100)) : 0}
							{@const isSelected = activeDay?.date === day.date}
							<button
								type="button"
								class="group flex h-full min-w-5 flex-1 flex-col items-center justify-end rounded-t-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
								aria-label={`${day.date}: ${formatStatNumber(day.value)} ${chartUnit}, ${day.sessionsCount} ${pluralRu(day.sessionsCount, ...adminStrings.analyticsSessionForms)}`}
								onmouseenter={() => (hoveredDayDate = day.date)}
								onfocus={() => (hoveredDayDate = day.date)}
								onclick={() => (hoveredDayDate = day.date)}
							>
								<div class="flex w-full flex-1 items-end">
									{#if day.value > 0}
										<div
											class="w-full rounded-t-md transition-all {isSelected
												? 'bg-primary'
												: 'bg-primary/70 group-hover:bg-primary'}"
											style="height: {heightPercent}%;"
										></div>
									{:else}
										<div
											class="h-0.5 w-full rounded-full transition-colors {isSelected
												? 'bg-primary/60'
												: 'bg-border/70 group-hover:bg-muted-foreground/50'}"
										></div>
									{/if}
								</div>

								<!-- Date label -->
								<span
									class="mt-2 truncate text-[10px] {isSelected
										? 'font-semibold text-foreground'
										: 'text-muted-foreground'}"
								>
									{day.date.slice(5)}
								</span>
							</button>
						{/each}
					</div>
					<div
						class="flex justify-between border-t border-border/40 pt-2 text-xs text-muted-foreground"
					>
						<span>0 {chartUnit}</span>
						<span
							>{adminStrings.analyticsChart30DaysPeakPrefix}{formatStatNumber(maxDailyValue)}
							{chartUnit}{adminStrings.analyticsChartPerDaySuffix}</span
						>
					</div>
				</div>
			{/if}
		</CardContent>
	</Card>

	<!-- Top Books & Chapters Grid -->
	<div class="grid gap-6 lg:grid-cols-2">
		<!-- Top Books -->
		<Card class="border-border/50">
			<CardHeader>
				<CardTitle class="flex items-center gap-2 text-base">
					<BookOpen class="h-4 w-4 text-blue-500" />
					{adminStrings.analyticsTopBooksTitle}
				</CardTitle>
				<CardDescription>{adminStrings.analyticsTopBooksDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				{#if data.topBooks.length === 0}
					<p class="py-6 text-center text-xs text-muted-foreground">
						{adminStrings.analyticsNoBookData}
					</p>
				{:else}
					<div class="space-y-3">
						{#each data.topBooks as book, i (book.bookId)}
							<div
								class="flex items-center justify-between rounded-lg border border-border/40 bg-card/40 p-3"
							>
								<div class="flex items-center gap-3">
									<span
										class="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-xs font-semibold"
									>
										{i + 1}
									</span>
									<div>
										<p class="text-sm leading-none font-medium">{book.title}</p>
										<p class="mt-1 text-xs text-muted-foreground">
											{book.sessionsCount}
											{pluralRu(book.sessionsCount, ...adminStrings.analyticsListenForms)}
										</p>
									</div>
								</div>
								<Badge variant="secondary" class="font-mono text-xs">
									{book.formattedDuration}
								</Badge>
							</div>
						{/each}
					</div>
				{/if}
			</CardContent>
		</Card>

		<!-- Top Chapters -->
		<Card class="border-border/50">
			<CardHeader>
				<CardTitle class="flex items-center gap-2 text-base">
					<Disc3 class="h-4 w-4 text-purple-500" />
					{adminStrings.analyticsTopChaptersTitle}
				</CardTitle>
				<CardDescription>{adminStrings.analyticsTopChaptersDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				{#if data.topChapters.length === 0}
					<p class="py-6 text-center text-xs text-muted-foreground">
						{adminStrings.analyticsNoChapterData}
					</p>
				{:else}
					<div class="space-y-3">
						{#each data.topChapters as ch, i (`${ch.chapterId}:${ch.versionId}`)}
							<div
								class="flex items-center justify-between rounded-lg border border-border/40 bg-card/40 p-3"
							>
								<div class="flex items-center gap-3">
									<span
										class="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-xs font-semibold"
									>
										{i + 1}
									</span>
									<div>
										<p class="text-sm leading-none font-medium">
											{ch.chapterTitle}
										</p>
										<p class="mt-1 text-xs text-muted-foreground">
											{ch.bookTitle ?? ''} • {ch.sessionsCount}
											{pluralRu(ch.sessionsCount, ...adminStrings.analyticsListenForms)} •
											{ch.versionId === 'default'
												? adminStrings.analyticsVersionNew
												: adminStrings.analyticsVersionOld}
										</p>
									</div>
								</div>
								<Badge variant="secondary" class="font-mono text-xs">
									{ch.formattedDuration}
								</Badge>
							</div>
						{/each}
					</div>
				{/if}
			</CardContent>
		</Card>
	</div>

	<!-- Recent Sessions Table -->
	<Card class="border-border/50">
		<CardHeader>
			<CardTitle class="flex items-center gap-2 text-base">
				<Activity class="h-4 w-4 text-emerald-500" />
				{adminStrings.analyticsRecentSessionsTitle}
			</CardTitle>
			<CardDescription>{adminStrings.analyticsRecentSessionsDesc}</CardDescription>
		</CardHeader>
		<CardContent>
			{#if data.recentSessions.length === 0}
				<p class="py-6 text-center text-xs text-muted-foreground">
					{adminStrings.analyticsNoSessionsYet}
				</p>
			{:else}
				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-border/40 text-muted-foreground">
							<tr>
								<th class="pb-2 font-medium">{adminStrings.analyticsChapterBookCol}</th>
								<th class="pb-2 font-medium">{adminStrings.analyticsListenerCol}</th>
								<th class="pb-2 font-medium">{adminStrings.analyticsListeningTimeCol}</th>
								<th class="pb-2 font-medium">{adminStrings.analyticsDateTimeCol}</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border/20">
							{#each data.recentSessions as session (session.id)}
								<tr>
									<td class="py-2.5 font-medium">
										<div>{session.chapterTitle}</div>
										<div class="text-[11px] text-muted-foreground">
											{session.bookTitle} •
											{session.versionId === 'default'
												? adminStrings.analyticsVersionNew
												: adminStrings.analyticsVersionOld}
										</div>
									</td>
									<td class="py-2.5 text-muted-foreground">{session.user}</td>
									<td class="py-2.5">
										<Badge variant="outline" class="font-mono text-[11px]">
											{session.formattedDuration}
										</Badge>
									</td>
									<td class="py-2.5 text-muted-foreground">
										{new Date(session.startedAt).toLocaleString('ru-RU')}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</CardContent>
	</Card>

	<!-- Umami Info Footer Card -->
	<Card class="border-border/40 bg-card/40">
		<CardContent class="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="space-y-1">
				<p class="text-sm font-semibold">{adminStrings.analyticsUmamiExternalTitle}</p>
				<p class="text-xs text-muted-foreground">
					{#if data.isUmamiConfigured}
						{adminStrings.analyticsUmamiConnectedDesc}
					{:else}
						{adminStrings.analyticsUmamiDocsDescPrefix}<code>PUBLIC_UMAMI_WEBSITE_ID</code
						>{adminStrings.analyticsUmamiDocsDescMiddle}<code>.env</code>.
					{/if}
				</p>
			</div>
			<a
				href={data.isUmamiConfigured && data.umamiHost ? data.umamiHost : 'https://umami.is/docs'}
				target="_blank"
				rel="external noopener noreferrer"
				class="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
			>
				{data.isUmamiConfigured
					? adminStrings.analyticsUmamiControlPanel
					: adminStrings.analyticsUmamiDocs}
				<ExternalLink class="h-3.5 w-3.5" />
			</a>
		</CardContent>
	</Card>
</div>

<BaseModal
	bind:open={donationsOpen}
	title={adminStrings.analyticsAllDonationsBtn}
	description={adminStrings.analyticsAllDonationsDesc}
	widthClass="sm:max-w-4xl"
>
	<div class="space-y-4">
		<ListFilterBar
			bind:search={donationSearch}
			bind:period={donationPeriod}
			bind:source={donationSource}
			bind:sort={donationSort}
			searchPlaceholder={adminStrings.analyticsSearchDonationsPlaceholder}
			sourceOptions={donationSourceOptions}
			sortOptions={donationSortOptions}
			resultCount={filteredDonations.length}
			totalCount={data.revenue.donationsCount}
		/>

		<div class="max-h-[55vh] overflow-y-auto overscroll-contain rounded-lg border">
			<div
				class="grid grid-cols-[1.5fr_1fr_1fr_auto] gap-2 border-b bg-muted/40 px-3 py-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
			>
				<span>{adminStrings.analyticsUserCol}</span><span>{adminStrings.analyticsAmountCol}</span
				><span>{adminStrings.analyticsDayPriceCol}</span><span>{adminStrings.analyticsWhenCol}</span
				>
			</div>
			{#each filteredDonations as donation (donation.id)}
				<div
					class="grid grid-cols-[1.5fr_1fr_1fr_auto] items-center gap-2 border-b border-border/40 px-3 py-2 text-xs last:border-0"
				>
					<div class="min-w-0">
						<p class="truncate font-medium">
							{donation.userName || donation.userId || adminStrings.analyticsDeletedDonor}
						</p>
						<p class="truncate text-[10px] text-muted-foreground">
							{donation.note || adminStrings.analyticsDonationDefaultNote}
						</p>
					</div>
					<span class="font-semibold">{formatMoney(donation.amountRub)} ₽</span>
					<span class="text-muted-foreground"
						>{donation.pricePerDay != null
							? donation.pricePerDay + adminStrings.analyticsPerDayUnit
							: '—'}</span
					>
					<time
						class="text-right text-[10px] text-muted-foreground"
						datetime={String(donation.createdAt)}>{formatDateTime(donation.createdAt)}</time
					>
				</div>
			{:else}
				<p class="p-6 text-center text-sm text-muted-foreground">
					{adminStrings.analyticsNothingFound}
				</p>
			{/each}
		</div>
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (donationsOpen = false)}>{strings.common.close}</Button
		>
	{/snippet}
</BaseModal>
