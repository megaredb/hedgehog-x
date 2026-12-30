<script lang="ts">
	import * as Card from '$lib/shared/ui/card';
	import { UserAvatar } from '$lib/shared/ui/common';
	import {
		formatRubAmount,
		type LeaderboardKind,
		type PublicDonorEntry
	} from '$lib/entities/donor';
	import { Lock } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { donorSecondaryLine, formatListeningHours, formatStreakDays } from './donorsView';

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
	<Card.Root class="overflow-hidden border-border/60 bg-card/60">
		<div class="divide-y divide-border/50">
			{#each donors as donor (donor.entryId)}
				<div class="flex items-center justify-between gap-3 px-4 py-3">
					<div class="flex min-w-0 items-center gap-3">
						<span
							class="w-7 shrink-0 text-center font-mono text-xs font-bold text-muted-foreground"
						>
							#{donor.rank}
						</span>
						<UserAvatar
							src={donor.avatar}
							name={donor.displayName}
							premium={premiumUserIds.has(donor.userId ?? '')}
							premiumLifetime={premiumLifetimeUserIds.has(donor.userId ?? '')}
							size={36}
							decorative
						/>
						<div class="min-w-0">
							<div class="flex items-center gap-1.5">
								<p class="truncate text-sm font-semibold text-foreground">
									{donor.displayName}
								</p>
							</div>
							<p class="text-[11px] text-muted-foreground">
								{donorSecondaryLine(donor, kind)}
							</p>
						</div>
					</div>

					<div class="shrink-0 text-right">
						{#if kind === 'donations'}
							{#if donor.amountRub !== null}
								<span class="font-mono text-sm font-bold text-foreground">
									{formatRubAmount(donor.amountRub)}
								</span>
							{:else}
								<span class="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
									<Lock class="h-3 w-3" />
									{strings.donors.hiddenShort}
								</span>
							{/if}
						{:else if kind === 'listening'}
							<span class="font-mono text-sm font-bold text-foreground">
								{formatListeningHours(donor.listeningSeconds)}
							</span>
						{:else}
							<span class="font-mono text-sm font-bold text-foreground">
								{formatStreakDays(donor.listeningStreak)}
							</span>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</Card.Root>
{/if}
