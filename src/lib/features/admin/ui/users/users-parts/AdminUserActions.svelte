<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import * as DropdownMenu from '$lib/shared/ui/dropdown-menu';
	import {
		Bell,
		Code,
		Crown,
		ExternalLink,
		Gift,
		Languages,
		MoreHorizontal,
		ShieldBan,
		ShieldCheck,
		SlidersHorizontal,
		Users
	} from '@lucide/svelte';
	import type { AdminUserHandlers, UserRow } from './users-page';

	let {
		user,
		currentUserRole,
		handlers
	}: { user: UserRow; currentUserRole: string; handlers: AdminUserHandlers } = $props();

	const isFullAdmin = $derived(currentUserRole === 'admin' || currentUserRole === 'author');
</script>

<div class="flex flex-wrap gap-1.5">
	<Button
		type="button"
		size="sm"
		variant={user.subscription?.active ? 'outline' : 'default'}
		class="gap-1"
		onclick={() => handlers.onGrant(user)}
	>
		<Gift class="h-3.5 w-3.5" />
		{user.subscription?.active ? adminStrings.usersExtendBtn : adminStrings.usersGrantBtn}
	</Button>
	<Button
		type="button"
		variant="outline"
		size="sm"
		class="gap-1"
		onclick={() => handlers.onOpenDetails(user.id)}
	>
		<ExternalLink class="h-3.5 w-3.5" />
		{adminStrings.usersOpenBtn}
	</Button>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger
			class="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
			aria-label={adminStrings.usersMoreActionsAria}
		>
			<MoreHorizontal class="h-4 w-4" />
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-56">
			<DropdownMenu.Item onSelect={() => handlers.onAdjust(user)}>
				<SlidersHorizontal class="h-4 w-4" />
				{adminStrings.usersAdjustBalanceExpiry}
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={() => handlers.onNotify(user)}>
				<Bell class="h-4 w-4" />
				Отправить уведомление
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				onSelect={() => handlers.onRoleChange(user, user.role === 'admin' ? 'user' : 'admin')}
			>
				<Users class="h-4 w-4" />
				{user.role === 'admin' ? adminStrings.usersMakeUser : adminStrings.usersMakeAdmin}
			</DropdownMenu.Item>
			{#if isFullAdmin}
				<DropdownMenu.Item onSelect={() => handlers.onMakeAuthor(user)}>
					<Crown class="h-4 w-4" />
					{adminStrings.usersMakeAuthor}
				</DropdownMenu.Item>
			{/if}
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				onSelect={() => handlers.onSetProfile(user, 'developer', Boolean(user.developerLink))}
			>
				<Code class="h-4 w-4" />
				{user.developerLink ? adminStrings.usersRemoveDeveloper : adminStrings.usersMarkDeveloper}
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={() => handlers.onSetProfile(user, 'translator', Boolean(user.translatorLink))}
			>
				<Languages class="h-4 w-4" />
				{user.translatorLink
					? adminStrings.usersRemoveTranslator
					: adminStrings.usersMarkTranslator}
			</DropdownMenu.Item>
			{#if isFullAdmin}
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					onSelect={() =>
						handlers.onSetTimecodeAccess(
							user,
							user.timecodeAccess === 'whitelist' ? 'default' : 'whitelist'
						)}
				>
					<ShieldCheck class="h-4 w-4" />
					{user.timecodeAccess === 'whitelist'
						? 'Таймкоды: убрать из WL'
						: 'Таймкоды: в белый список'}
				</DropdownMenu.Item>
				<DropdownMenu.Item
					onSelect={() =>
						handlers.onSetTimecodeAccess(
							user,
							user.timecodeAccess === 'blacklist' ? 'default' : 'blacklist'
						)}
				>
					<ShieldBan class="h-4 w-4" />
					{user.timecodeAccess === 'blacklist' ? 'Таймкоды: снять ЧС' : 'Таймкоды: в чёрный список'}
				</DropdownMenu.Item>
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</div>
