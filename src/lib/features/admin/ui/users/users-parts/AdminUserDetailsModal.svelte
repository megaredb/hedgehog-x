<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { formatMoscowDateLong, formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import type { ComponentProps } from 'svelte';
	import AdminUserDetailSubscription from './AdminUserDetailSubscription.svelte';
	import AdminUserDonationsList from './AdminUserDonationsList.svelte';
	import AdminUserEventsList from './AdminUserEventsList.svelte';
	import AdminUserStatusBadge from './AdminUserStatusBadge.svelte';
	import { formatMoney, type UserDonation, type UserEvent, type UserRow } from './users-page';

	let {
		open = $bindable(false),
		user,
		events,
		donations,
		onClose,
		onGrant,
		onAdjust,
		modal = true,
		portalProps
	}: {
		open?: boolean;
		user: UserRow | null;
		events: UserEvent[];
		donations: UserDonation[];
		onClose: () => void;
		onGrant: (user: UserRow) => void;
		onAdjust: (user: UserRow) => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	} = $props();
</script>

<BaseModal
	mobileDrawer
	bind:open
	title={adminStrings.usersCardTitle}
	description={adminStrings.usersCardDesc}
	widthClass="sm:max-w-xl"
	{modal}
	{portalProps}
	{onClose}
>
	{#if user}
		<div class="space-y-4">
			<div class="flex items-center gap-3">
				<UserAvatar
					src={resolveUserAvatarSrc(user)}
					name={user.name}
					premium={Boolean(user.subscription?.active)}
					premiumLifetime={Boolean(user.subscription?.isLifetime)}
					size={48}
					decorative
				/>
				<div class="min-w-0 flex-1">
					<p class="flex flex-wrap items-center gap-2 text-base font-semibold">
						{user.name}
						<AdminUserStatusBadge summary={user.subscription} padding="px-2" />
					</p>
					<p class="truncate text-xs text-muted-foreground">{user.identityId}</p>
					<p class="truncate font-mono text-[10px] text-muted-foreground">{user.id}</p>
					<p class="mt-0.5 text-[10px] text-muted-foreground">
						{adminStrings.usersRegisteredPrefix}{formatMoscowDateLong(user.createdAt)}
					</p>
				</div>
			</div>

			<AdminUserDetailSubscription {user} {onGrant} {onAdjust} />

			<div class="grid grid-cols-3 gap-2 rounded-lg border border-border/60 p-3 text-xs">
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersRevenueLabel}
					</p>
					<p class="mt-0.5 text-sm font-semibold">{formatMoney(user.donations.totalRub)} ₽</p>
				</div>
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersDonationsCountLabel}
					</p>
					<p class="mt-0.5 text-sm font-semibold">{user.donations.donationsCount}</p>
				</div>
				<div>
					<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
						{adminStrings.usersLastLabel}
					</p>
					<p class="mt-0.5 text-sm font-semibold">
						{user.donations.lastDonationAt
							? formatMoscowDateTime(user.donations.lastDonationAt)
							: '—'}
					</p>
				</div>
			</div>

			<AdminUserDonationsList {donations} userId={user.id} />

			<AdminUserEventsList {events} />

			<div class="flex justify-end">
				<Button variant="outline" onclick={onClose}>{strings.common.close}</Button>
			</div>
		</div>
	{/if}
</BaseModal>
