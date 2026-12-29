<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { enhance } from '$app/forms';
	import { DiscordIcon, TelegramIcon } from '$lib/shared/ui/brand-icons';
	import {
		Crown,
		Gift,
		Infinity as InfinityIcon,
		RefreshCw,
		SlidersHorizontal
	} from '@lucide/svelte';
	import { expiryLabel, type UserRow } from './users-page';

	let {
		user,
		onGrant,
		onAdjust
	}: { user: UserRow; onGrant: (user: UserRow) => void; onAdjust: (user: UserRow) => void } =
		$props();
</script>

<div class="rounded-lg border border-success-500/20 bg-success-500/5 p-3">
	<div class="flex items-center justify-between gap-2">
		<div>
			<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
				{adminStrings.usersSubLabel}
			</p>
			<p class="mt-0.5 text-sm font-semibold">{expiryLabel(user.subscription)}</p>
		</div>
		<Crown class="h-5 w-5 text-success-500" />
	</div>
	<div class="mt-2 flex flex-wrap gap-1.5">
		{#if user.subscription?.telegramActive}
			<Badge variant="outline" class="gap-1 text-[10px]"
				><TelegramIcon class="h-3 w-3" decorative />Telegram</Badge
			>
		{/if}
		{#if user.subscription?.discordActive}
			<Badge variant="outline" class="gap-1 text-[10px]"
				><DiscordIcon class="h-3 w-3" decorative />Discord</Badge
			>
		{/if}
		{#if user.subscription?.isLifetime}
			<Badge variant="outline" class="gap-1 text-[10px]"
				><InfinityIcon class="h-3 w-3" />{adminStrings.usersStatusLifetime}</Badge
			>
		{/if}
		{#if user.subscription?.expiresAt}
			<Badge variant="outline" class="gap-1 text-[10px]"
				><Gift class="h-3 w-3" />{adminStrings.usersManualBadge}</Badge
			>
		{/if}
	</div>
	<div class="mt-3 flex flex-wrap gap-2">
		<Button size="sm" onclick={() => onGrant(user)} class="gap-1"
			><Gift class="h-3.5 w-3.5" />{adminStrings.usersGrantBtn}</Button
		>
		<Button size="sm" variant="outline" onclick={() => onAdjust(user)} class="gap-1"
			><SlidersHorizontal class="h-3.5 w-3.5" />{adminStrings.usersAdjustBtn}</Button
		>
		<form method="POST" action="?/check" use:enhance>
			<input type="hidden" name="userId" value={user.id} />
			<Button type="submit" size="sm" variant="outline" class="gap-1"
				><RefreshCw class="h-3.5 w-3.5" />{adminStrings.usersCheckSourcesBtn}</Button
			>
		</form>
		{#if user.subscription?.revoked}
			<form method="POST" action="?/restore" use:enhance>
				<input type="hidden" name="userId" value={user.id} />
				<Button type="submit" size="sm" variant="default">{adminStrings.usersRestoreBtn}</Button>
			</form>
		{:else}
			<form method="POST" action="?/revoke" use:enhance>
				<input type="hidden" name="userId" value={user.id} />
				<Button type="submit" size="sm" variant="ghost">{adminStrings.usersRevokeBtn}</Button>
			</form>
		{/if}
		{#if user.subscription?.blocked}
			<form method="POST" action="?/block" use:enhance>
				<input type="hidden" name="userId" value={user.id} />
				<input type="hidden" name="blocked" value="0" />
				<Button type="submit" size="sm" variant="outline">{adminStrings.usersUnblockBtn}</Button>
			</form>
		{:else}
			<form method="POST" action="?/block" use:enhance>
				<input type="hidden" name="userId" value={user.id} />
				<input type="hidden" name="blocked" value="1" />
				<Button type="submit" size="sm" variant="destructive">{adminStrings.usersBlockBtn}</Button>
			</form>
		{/if}
	</div>
</div>
