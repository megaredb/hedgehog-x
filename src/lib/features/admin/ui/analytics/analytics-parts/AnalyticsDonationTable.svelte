<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { formatMoscowDateTime } from '$lib/shared/lib/utils';
	import {
		donationDisplayName,
		donationNote,
		donationPriceLabel,
		formatMoney,
		type AnalyticsRevenueRow,
		type DonationListVariant
	} from './analytics-view';

	let {
		donations,
		variant = 'full'
	}: { donations: readonly AnalyticsRevenueRow[]; variant?: DonationListVariant } = $props();

	const isRecent = $derived(variant === 'recent');
</script>

{#if isRecent && donations.length === 0}
	<div class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
		{adminStrings.analyticsNoManualDonations}
	</div>
{:else}
	<div
		class={isRecent
			? 'overflow-hidden rounded-lg border border-border/60'
			: 'max-h-[55vh] overflow-y-auto overscroll-contain rounded-lg border'}
	>
		<div
			class="grid gap-2 border-b bg-muted/40 px-3 py-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase {isRecent
				? 'grid-cols-[1fr_auto] sm:grid-cols-[1.5fr_1fr_1fr_auto]'
				: 'grid-cols-[1.5fr_1fr_1fr_auto]'}"
		>
			<span>{adminStrings.analyticsUserCol}</span>
			<span class={isRecent ? 'hidden sm:block' : ''}>{adminStrings.analyticsAmountCol}</span>
			<span class={isRecent ? 'hidden sm:block' : ''}>{adminStrings.analyticsDayPriceCol}</span>
			<span>{adminStrings.analyticsWhenCol}</span>
		</div>
		{#each donations as donation (donation.id)}
			<div
				class="grid items-center gap-2 border-b border-border/40 px-3 py-2 text-xs last:border-0 {isRecent
					? 'grid-cols-[1fr_auto] sm:grid-cols-[1.5fr_1fr_1fr_auto]'
					: 'grid-cols-[1.5fr_1fr_1fr_auto]'}"
			>
				<div class="min-w-0">
					<p class="truncate font-medium">{donationDisplayName(donation)}</p>
					<p class="truncate text-[10px] text-muted-foreground">
						{donationNote(donation, variant)}
					</p>
				</div>
				<span class={isRecent ? 'hidden font-semibold sm:block' : 'font-semibold'}>
					{formatMoney(donation.amountRub)} ₽
				</span>
				<span class={isRecent ? 'hidden text-muted-foreground sm:block' : 'text-muted-foreground'}>
					{donationPriceLabel(donation.pricePerDay)}
				</span>
				<time
					class="text-right text-[10px] text-muted-foreground"
					datetime={String(donation.createdAt)}>{formatMoscowDateTime(donation.createdAt)}</time
				>
			</div>
		{:else}
			<p class="p-6 text-center text-sm text-muted-foreground">
				{adminStrings.analyticsNothingFound}
			</p>
		{/each}
	</div>
{/if}
