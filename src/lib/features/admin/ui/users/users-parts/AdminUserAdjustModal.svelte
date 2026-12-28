<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Input } from '$lib/shared/ui/input';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import type { ComponentProps } from 'svelte';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import {
		currentSubscriptionLabel,
		formatMoney,
		type AdjustSubMode,
		type UserRow
	} from './users-page';

	let {
		user,
		onClose,
		modal = true,
		portalProps
	}: {
		user: UserRow;
		onClose: () => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	} = $props();

	let modalOpen = $state(true);
	let adjustSubMode = $state<AdjustSubMode>(
		untrack(() => (user.subscription?.isLifetime ? 'exact_date' : 'delta_days'))
	);
	let adjustDeltaDays = $state(-30);
	let adjustExactDate = $state(
		untrack(() =>
			user.subscription?.expiresAt
				? new Date(user.subscription.expiresAt).toISOString().slice(0, 10)
				: new Date().toISOString().slice(0, 10)
		)
	);
	let adjustSubNote = $state('');
	let adjustDeltaRub = $state(-500);
	let adjustDonationNote = $state('');
	let adjustSubSubmitting = $state(false);
	let adjustDonationSubmitting = $state(false);

	function close() {
		modalOpen = false;
		onClose();
	}
</script>

<BaseModal
	bind:open={modalOpen}
	title={adminStrings.usersAdjustModalTitle}
	description={`${user.name} · ${user.identityId}`}
	widthClass="sm:max-w-lg"
	onClose={close}
	{modal}
	{portalProps}
>
	<div class="space-y-5 py-1">
		<form
			method="POST"
			action="?/adjustSubscription"
			use:enhance={() => {
				adjustSubSubmitting = true;
				return async ({ result, update }) => {
					await update();
					adjustSubSubmitting = false;
					if (result.type === 'success') close();
				};
			}}
			class="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4"
		>
			<input type="hidden" name="userId" value={user.id} />
			<input type="hidden" name="mode" value={adjustSubMode} />
			<div class="flex items-center justify-between gap-2">
				<h3 class="text-sm font-semibold">{adminStrings.usersSubLabel}</h3>
				<span class="text-xs text-muted-foreground"
					>{currentSubscriptionLabel(user.subscription)}</span
				>
			</div>

			<div class="grid grid-cols-3 gap-1.5">
				<Button
					type="button"
					size="sm"
					variant={adjustSubMode === 'delta_days' ? 'default' : 'outline'}
					class="h-8 text-xs"
					disabled={Boolean(user.subscription?.isLifetime)}
					onclick={() => (adjustSubMode = 'delta_days')}
				>
					{adminStrings.usersAdjustDeltaDaysBtn}
				</Button>
				<Button
					type="button"
					size="sm"
					variant={adjustSubMode === 'exact_date' ? 'default' : 'outline'}
					class="h-8 text-xs"
					onclick={() => (adjustSubMode = 'exact_date')}
				>
					{adminStrings.usersAdjustExactDateBtn}
				</Button>
				<Button
					type="button"
					size="sm"
					variant={adjustSubMode === 'clear' ? 'destructive' : 'outline'}
					class="h-8 text-xs"
					onclick={() => (adjustSubMode = 'clear')}
				>
					{adminStrings.usersAdjustClearBtn}
				</Button>
			</div>

			{#if adjustSubMode === 'delta_days'}
				<label class="block space-y-1 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersAdjustDeltaDaysHint}</span>
					<Input
						name="deltaDays"
						type="number"
						bind:value={adjustDeltaDays}
						placeholder="-30"
						required
					/>
				</label>
			{:else if adjustSubMode === 'exact_date'}
				<label class="block space-y-1 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersAdjustExactDateHint}</span>
					<DateTimePicker name="exactDate" mode="date" bind:value={adjustExactDate} required />
				</label>
			{:else}
				<Alert variant="warning">{adminStrings.usersAdjustClearWarn}</Alert>
			{/if}

			<label class="block space-y-1 text-xs">
				<span class="text-muted-foreground">{adminStrings.usersAdjustReasonLabel}</span>
				<Input
					name="note"
					bind:value={adjustSubNote}
					placeholder={adminStrings.usersAdjustSubPlaceholder}
					maxlength={500}
				/>
			</label>

			<div class="flex justify-end">
				<Button
					type="submit"
					size="sm"
					loading={adjustSubSubmitting}
					disabled={adjustSubSubmitting}
				>
					{adjustSubSubmitting ? strings.common.saving : adminStrings.usersAdjustApplySubBtn}
				</Button>
			</div>
		</form>

		<!-- Donation balance adjustment -->
		<form
			method="POST"
			action="?/adjustDonations"
			use:enhance={() => {
				adjustDonationSubmitting = true;
				return async ({ result, update }) => {
					await update();
					adjustDonationSubmitting = false;
					if (result.type === 'success') close();
				};
			}}
			class="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4"
		>
			<input type="hidden" name="userId" value={user.id} />
			<div class="flex items-center justify-between gap-2">
				<h3 class="text-sm font-semibold">{adminStrings.usersAdjustDonationsTitle}</h3>
				<span class="font-mono text-xs font-semibold">
					{adminStrings.usersAdjustCurrentBalancePrefix}{formatMoney(user.donations.totalRub)} ₽
				</span>
			</div>

			<label class="block space-y-1 text-xs">
				<span class="text-muted-foreground">{adminStrings.usersAdjustDeltaRubHint}</span>
				<Input
					name="deltaRub"
					type="number"
					bind:value={adjustDeltaRub}
					placeholder="-500"
					required
				/>
			</label>

			<label class="block space-y-1 text-xs">
				<span class="text-muted-foreground">{adminStrings.usersAdjustReasonLabel}</span>
				<Input
					name="note"
					bind:value={adjustDonationNote}
					placeholder={adminStrings.usersAdjustDonationPlaceholder}
					maxlength={500}
				/>
			</label>

			<div class="flex justify-end">
				<Button
					type="submit"
					size="sm"
					variant="secondary"
					loading={adjustDonationSubmitting}
					disabled={adjustDonationSubmitting}
				>
					{adjustDonationSubmitting ? strings.common.saving : adminStrings.usersAdjustDonationsBtn}
				</Button>
			</div>
		</form>
	</div>
</BaseModal>
