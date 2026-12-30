<script lang="ts">
	import * as Card from '$lib/shared/ui/card';
	import { Badge } from '$lib/shared/ui/badge';
	import { UserAvatar } from '$lib/shared/ui/common';
	import {
		formatRubAmount,
		type LeaderboardKind,
		type PublicDonorEntry
	} from '$lib/entities/donor';
	import { Crown, Lock, Medal } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		donorSecondaryLine,
		formatListeningHours,
		formatStreakDays,
		medalAccent,
		podiumOrderClass,
		podiumPedestalClass
	} from './donorsView';

	interface Props {
		donors: readonly PublicDonorEntry[];
		premiumUserIds?: ReadonlySet<string>;
		premiumLifetimeUserIds?: ReadonlySet<string>;
		kind: LeaderboardKind;
	}

	let {
		donors,
		premiumUserIds = new Set(),
		premiumLifetimeUserIds = new Set(),
		kind
	}: Props = $props();
</script>

{#if donors.length > 0}
	<!-- Top 3 stepped podium: 2nd left, 1st center (highest), 3rd right (lowest) -->
	<div
		class="mb-8 grid items-end gap-4 {donors.length === 1
			? 'mx-auto max-w-xs grid-cols-1'
			: donors.length === 2
				? 'mx-auto max-w-2xl sm:grid-cols-2'
				: 'sm:grid-cols-3'}"
	>
		{#each donors as donor (donor.entryId)}
			<div class="flex flex-col {podiumOrderClass(donor.rank)}">
				<Card.Root
					class="relative overflow-hidden rounded-b-none border-b-0 border-border/60 bg-card/80 transition hover:border-border hover:shadow-md {donor.rank ===
					1
						? 'ring-1 ring-warning-400/40'
						: ''}"
				>
					<Card.Content
						class="flex flex-col items-center text-center {donor.rank === 1 ? 'p-6' : 'p-4 sm:p-5'}"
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

						<div class="mb-3">
							<UserAvatar
								src={donor.avatar}
								name={donor.displayName}
								premium={premiumUserIds.has(donor.userId ?? '')}
								premiumLifetime={premiumLifetimeUserIds.has(donor.userId ?? '')}
								size={donor.rank === 1 ? 80 : 60}
								decorative
							/>
						</div>

						<p class="max-w-full truncate text-base font-bold text-foreground">
							{donor.displayName}
						</p>
						<p class="mt-0.5 text-[11px] text-muted-foreground">
							{donorSecondaryLine(donor, kind)}
						</p>

						<div class="mt-3">
							{#if kind === 'donations'}
								{#if donor.amountRub !== null}
									<Badge variant="secondary" class="font-mono text-xs font-bold">
										{formatRubAmount(donor.amountRub)}
									</Badge>
								{:else}
									<span
										class="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground"
									>
										<Lock class="h-3 w-3" />
										{strings.donors.amountHidden}
									</span>
								{/if}
							{:else if kind === 'listening'}
								<Badge variant="secondary" class="font-mono text-xs font-bold">
									{formatListeningHours(donor.listeningSeconds)}
								</Badge>
							{:else}
								<Badge variant="secondary" class="font-mono text-xs font-bold">
									{formatStreakDays(donor.listeningStreak)}
									{strings.donors.streakSuffix}
								</Badge>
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
					{strings.donors.rankPlace(donor.rank)}
				</div>
			</div>
		{/each}
	</div>
{/if}
