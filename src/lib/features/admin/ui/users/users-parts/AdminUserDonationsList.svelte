<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { enhance } from '$app/forms';
	import { Trash2, Wallet } from '@lucide/svelte';
	import { formatMoney, type UserDonation } from './users-page';

	let { donations, userId }: { donations: UserDonation[]; userId: string } = $props();
</script>

{#if donations.length > 0}
	<div>
		<h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
			<Wallet class="h-4 w-4" />{adminStrings.usersCountedDonationsTitle} ({donations.length})
		</h3>
		<div class="max-h-44 space-y-1 overflow-y-auto overscroll-contain rounded-lg border p-2">
			{#each donations as donation (donation.id)}
				<div
					class="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
				>
					<div class="min-w-0">
						<p class="font-semibold">
							{formatMoney(donation.amountRub)} ₽
							<span class="font-normal text-muted-foreground">· {donation.source}</span>
						</p>
						{#if donation.note}
							<p class="truncate text-[10px] text-muted-foreground">{donation.note}</p>
						{/if}
					</div>
					<div class="flex shrink-0 items-center gap-2">
						<time class="text-[10px] text-muted-foreground"
							>{formatMoscowDateTime(donation.createdAt)}</time
						>
						<form method="POST" action="?/deleteDonation" use:enhance>
							<input type="hidden" name="userId" value={userId} />
							<input type="hidden" name="donationId" value={donation.id} />
							<Button
								type="submit"
								size="icon"
								variant="ghost"
								class="h-6 w-6 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
								title={adminStrings.usersDeleteDonationTitle}
								aria-label={adminStrings.usersDeleteDonationAria}
							>
								<Trash2 class="h-3.5 w-3.5" />
							</Button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	</div>
{/if}
