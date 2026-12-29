<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { formatMoscowDateLong, formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
	import { CalendarDays, Wallet } from '@lucide/svelte';
	import type { PresenceUserState } from '$lib/shared/lib/presence';
	import AdminUserPresenceBadge from './AdminUserPresenceBadge.svelte';
	import AdminUserPresenceLine from './AdminUserPresenceLine.svelte';
	import AdminUserRoleBadge from './AdminUserRoleBadge.svelte';
	import AdminUserStatusBadge from './AdminUserStatusBadge.svelte';
	import { formatMoney, providerLabel, type UserRow } from './users-page';

	let {
		user,
		presence,
		isSelf
	}: { user: UserRow; presence: PresenceUserState | null; isSelf: boolean } = $props();
</script>

<div class="flex min-w-0 items-start gap-3">
	<UserAvatar
		src={resolveUserAvatarSrc(user)}
		name={user.name}
		premium={Boolean(user.subscription?.active)}
		premiumLifetime={Boolean(user.subscription?.isLifetime)}
		size={40}
		decorative
	/>
	<div class="min-w-0">
		<p class="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
			{user.name}
			{#if isSelf}
				<span class="text-xs font-normal text-muted-foreground">{adminStrings.usersSelfBadge}</span>
			{/if}
			<AdminUserRoleBadge role={user.role} />
			<AdminUserStatusBadge summary={user.subscription} />
			{#if presence}
				<AdminUserPresenceBadge />
			{/if}
		</p>
		<p class="truncate text-xs text-muted-foreground">
			{user.identityId}
			{#if user.providers.length}
				{adminStrings.usersLoginPrefix}{user.providers.map(providerLabel).join(', ')}
			{/if}
		</p>
		<p class="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
			<CalendarDays class="h-3 w-3 shrink-0" />
			<span>{adminStrings.usersRegisteredPrefix}{formatMoscowDateLong(user.createdAt)}</span>
		</p>
		{#if presence}
			<AdminUserPresenceLine {presence} />
		{/if}
		{#if user.role !== 'author'}
			<p class="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
				<Wallet class="h-3 w-3" />
				{#if user.donations.totalRub > 0}
					{adminStrings.usersRevenuePrefix}<strong class="text-foreground"
						>{formatMoney(user.donations.totalRub)} ₽</strong
					>
					{#if user.donations.lastDonationAt}{adminStrings.usersLastDonationPrefix}{formatMoscowDateTime(
							user.donations.lastDonationAt
						)}{/if}
				{:else}
					{adminStrings.usersNoDonations}
				{/if}
			</p>
		{/if}
	</div>
</div>
