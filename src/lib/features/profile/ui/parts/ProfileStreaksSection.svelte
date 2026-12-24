<script lang="ts">
	import { CalendarDays, Flame, Headphones } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { formatStreakPeriod, type StreakSummary } from '$lib/entities/listening';
	import { pluralRu } from '$lib/shared/lib/utils';

	interface Props {
		streaks: { visits: StreakSummary; listening: StreakSummary };
	}

	let { streaks }: Props = $props();

	const cards = $derived([
		{
			key: 'visits',
			label: strings.profile.visitsStreakLabel,
			icon: CalendarDays,
			summary: streaks.visits
		},
		{
			key: 'listening',
			label: strings.profile.listeningStreakLabel,
			icon: Headphones,
			summary: streaks.listening
		}
	]);
</script>

<section
	id="activity-streaks"
	class="mt-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm"
>
	<div class="flex items-center gap-2">
		<Flame class="size-5 text-orange-500" />
		<h2 class="text-lg font-bold tracking-tight">{strings.profile.streaksHeading}</h2>
	</div>
	<p class="mt-1 text-sm text-muted-foreground">{strings.profile.streaksSubtitle}</p>
	<div class="mt-4 grid gap-3 sm:grid-cols-2">
		{#each cards as card (card.key)}
			{@const Icon = card.icon}
			<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
				<p class="flex items-center gap-2 text-sm font-medium">
					<Icon class="size-4 text-muted-foreground" />
					{card.label}
				</p>
				<p class="mt-2 flex flex-wrap items-baseline gap-1.5">
					<span class="text-3xl font-bold tabular-nums">{card.summary.current}</span>
					<span class="text-sm text-muted-foreground">
						{pluralRu(card.summary.current, 'день', 'дня', 'дней')}
						{strings.profile.streakCurrentSuffix}
					</span>
				</p>
				<dl class="mt-3 space-y-1 text-xs">
					<div class="flex items-baseline justify-between gap-3">
						<dt class="text-muted-foreground">{strings.profile.streakMaxLabel}</dt>
						<dd class="font-medium tabular-nums">
							{card.summary.max}
							{pluralRu(card.summary.max, 'день', 'дня', 'дней')}
						</dd>
					</div>
					<div class="flex items-baseline justify-between gap-3">
						<dt class="text-muted-foreground">{strings.profile.streakMaxPeriodLabel}</dt>
						<dd class="text-right font-medium tabular-nums">
							{formatStreakPeriod(card.summary.maxPeriodStart, card.summary.maxPeriodEnd)}
						</dd>
					</div>
				</dl>
			</div>
		{/each}
	</div>
</section>
