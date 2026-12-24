<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { formatMoscowDateLong } from '$lib/shared/lib/utils';
	import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { Input } from '$lib/shared/ui/input';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import type { ComponentProps } from 'svelte';
	import { enhance } from '$app/forms';
	import { pluralDays } from '$lib/entities/subscription';
	import { Ban, Infinity as InfinityIcon } from '@lucide/svelte';
	import {
		currentSubscriptionLabel,
		grantPreview,
		grantSubmitLabel,
		subscriptionStatusLabel,
		type GrantMode,
		type UserRow
	} from './users-page';

	let {
		user,
		price,
		formError = null,
		onClose,
		modal = true,
		portalProps
	}: {
		user: UserRow;
		price: number;
		formError?: string | null;
		onClose: () => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	} = $props();

	let modalOpen = $state(true);
	let grantMode = $state<GrantMode>('days');
	let grantDays = $state(30);
	let grantAmount = $state(1000);
	let grantNote = $state('');
	let grantIdempotencyKey = $state(crypto.randomUUID());
	let grantSubmitting = $state(false);

	const preview = $derived(
		grantPreview({
			mode: grantMode,
			amount: grantAmount,
			days: grantDays,
			price,
			currentExpiresAt: user.subscription?.expiresAt ? new Date(user.subscription.expiresAt) : null
		})
	);
	const grantBlocked = $derived(Boolean(user.subscription?.blocked));

	function close() {
		modalOpen = false;
		onClose();
	}
</script>

<BaseModal
	bind:open={modalOpen}
	title={adminStrings.usersGrantModalTitle}
	description={`${adminStrings.usersGrantModalDescPrefix}${price}${adminStrings.usersGrantModalDescSuffix}`}
	widthClass="sm:max-w-xl"
	onClose={close}
	{modal}
	{portalProps}
>
	<form
		method="POST"
		action="?/grant"
		use:enhance={() => {
			grantSubmitting = true;
			return async ({ result, update }) => {
				await update();
				grantSubmitting = false;
				if (result.type === 'success') close();
			};
		}}
		class="space-y-4"
	>
		<input type="hidden" name="userId" value={user.id} />
		<input type="hidden" name="mode" value={grantMode} />
		<input type="hidden" name="idempotencyKey" value={grantIdempotencyKey} />
		<div class="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5">
			<UserAvatar
				src={resolveUserAvatarSrc(user)}
				name={user.name}
				premium={Boolean(user.subscription?.active)}
				size={36}
				decorative
			/>
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-semibold">{user.name}</p>
				<p class="truncate text-xs text-muted-foreground">{user.identityId}</p>
			</div>
			<div class="text-right text-xs">
				<p class="text-muted-foreground">{adminStrings.usersNowLabel}</p>
				<p class="font-medium">{subscriptionStatusLabel(user.subscription)}</p>
			</div>
		</div>

		{#if grantBlocked}
			<div
				class="flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
			>
				<Ban class="mt-0.5 h-4 w-4 shrink-0" />
				{adminStrings.usersGrantBlockedWarn}
			</div>
		{/if}

		<div class="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
			<button
				type="button"
				class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'days'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground'}"
				onclick={() => (grantMode = 'days')}>{adminStrings.usersGrantModeDays}</button
			>
			<button
				type="button"
				class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'amount'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground'}"
				onclick={() => (grantMode = 'amount')}>{adminStrings.usersGrantModeAmount}</button
			>
			<button
				type="button"
				class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'lifetime'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground'}"
				onclick={() => (grantMode = 'lifetime')}>{adminStrings.usersGrantModeLifetime}</button
			>
		</div>

		{#if grantMode === 'days'}
			<label class="block space-y-1.5 text-xs font-medium">
				{adminStrings.usersGrantDaysCountLabel}
				<Input name="days" type="number" min="1" max="36500" bind:value={grantDays} />
				<span class="block text-[11px] font-normal text-muted-foreground"
					>{adminStrings.usersGrantDaysExamplePrefix}{30 *
						price}{adminStrings.usersGrantDaysExampleSuffix}</span
				>
			</label>
		{:else if grantMode === 'amount'}
			<label class="block space-y-1.5 text-xs font-medium">
				{adminStrings.usersGrantAmountLabel}
				<Input name="amountRub" type="number" min={price} max="1000000" bind:value={grantAmount} />
				<span class="block text-[11px] font-normal text-muted-foreground">
					{preview.days}
					{pluralDays(
						preview.days
					)}{adminStrings.usersGrantRemainderMiddle}{preview.remainder}{adminStrings.usersGrantRemainderSuffix}
				</span>
			</label>
		{:else}
			<div
				class="flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
			>
				<InfinityIcon class="mt-0.5 h-4 w-4 shrink-0" />
				{adminStrings.usersGrantLifetimeWarn}
			</div>
		{/if}

		<div
			class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-success-500/20 bg-success-500/5 p-3 text-xs"
		>
			<div>
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.usersNowLabel}
				</p>
				<p class="mt-0.5 font-semibold">{currentSubscriptionLabel(user.subscription)}</p>
			</div>
			<span class="text-success-600">→</span>
			<div>
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.usersWillBecomeLabel}
				</p>
				<p class="mt-0.5 font-semibold">
					{grantMode === 'lifetime'
						? adminStrings.usersUnlimited
						: preview.newExpiresAt
							? formatMoscowDateLong(preview.newExpiresAt) +
								' · ' +
								preview.days +
								' ' +
								pluralDays(preview.days)
							: adminStrings.usersSpecifyAmount}
				</p>
			</div>
		</div>

		<label class="block space-y-1.5 text-xs font-medium">
			{adminStrings.usersCommentLabel}
			<span class="font-normal text-muted-foreground">{adminStrings.usersOptionalSuffix}</span>
			<textarea
				name="note"
				bind:value={grantNote}
				class="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
				placeholder={adminStrings.usersGrantNotePlaceholder}></textarea>
			<span class="block text-[11px] font-normal text-muted-foreground"
				>{adminStrings.usersGrantNoteHint}</span
			>
		</label>

		{#if formError}
			<div
				class="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive"
				role="alert"
			>
				{formError}
			</div>
		{/if}

		<div class="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
			<p class="max-w-70 text-[11px] text-muted-foreground">
				{adminStrings.usersGrantAuditHint}
			</p>
			<div class="flex gap-2">
				<Button type="button" variant="outline" onclick={close}>{strings.common.cancel}</Button>
				<Button
					type="submit"
					disabled={grantSubmitting || (grantMode !== 'lifetime' && preview.days < 1)}
				>
					{grantSubmitLabel(grantMode, preview.days)}
				</Button>
			</div>
		</div>
	</form>
</BaseModal>
