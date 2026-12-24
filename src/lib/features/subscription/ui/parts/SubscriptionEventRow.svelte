<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { CryptoIcon } from '$lib/shared/ui/common';
	import { pluralDays } from '$lib/entities/subscription';
	import { subscriptionEventLabel, type SubscriptionEventView } from './subscriptionView';

	interface Props {
		event: SubscriptionEventView;
		/** Donations show the amount; history shows the human event label. */
		variant?: 'donation' | 'history';
		/** Donation cards add the historical suffix or days/price details; modals omit them. */
		showDetails?: boolean;
	}

	let { event, variant = 'donation', showDetails = false }: Props = $props();
</script>

<div
	class="flex items-start justify-between gap-3 border-b border-border/40 py-2 text-xs last:border-0"
>
	<div class="min-w-0">
		<p class="flex items-center gap-1.5 font-medium">
			{#if event.source === 'ton' && (variant === 'donation' || event.type === 'donation')}
				<CryptoIcon symbol="ton" size={14} />
			{/if}
			{#if variant === 'history'}
				{subscriptionEventLabel(event)}
			{:else}
				{event.amountRub?.toLocaleString('ru-RU')} ₽
				{#if showDetails}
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
				{/if}
			{/if}
		</p>
		<p class="truncate text-xs text-muted-foreground">
			{#if variant === 'history'}
				{event.note ||
					(event.source === 'manual' ? strings.subscription.sourceAdminBadge : event.source)}
			{:else}
				{event.note ||
					(showDetails
						? strings.subscription.donationFromAdminFallback
						: strings.subscription.donationFallback)}
			{/if}
		</p>
	</div>
	<time class="shrink-0 text-xs text-muted-foreground" datetime={String(event.createdAt)}
		>{formatMoscowDateTime(event.createdAt)}</time
	>
</div>
