<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { enhance } from '$app/forms';
	import type { PresenceUserState } from '$lib/shared/lib/presence';
	import AdminUserActions from './AdminUserActions.svelte';
	import AdminUserIdentity from './AdminUserIdentity.svelte';
	import AdminUserSourceBadges from './AdminUserSourceBadges.svelte';
	import type { AdminUserHandlers, UserRow } from './users-page';

	let {
		user,
		presence,
		isSelf,
		currentUserRole,
		handlers
	}: {
		user: UserRow;
		presence: PresenceUserState | null;
		isSelf: boolean;
		currentUserRole: string;
		handlers: AdminUserHandlers;
	} = $props();
</script>

<div class="space-y-3 rounded-lg border border-border/70 p-3">
	<div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
		<AdminUserIdentity {user} {presence} {isSelf} />

		{#if user.role === 'author'}
			<div class="flex flex-wrap items-center gap-2">
				<Badge variant="secondary">{adminStrings.usersRoleAuthor}</Badge>
				<form method="POST" action="?/authorStats" use:enhance>
					<input type="hidden" name="userId" value={user.id} />
					<Button type="submit" variant="outline" size="sm">
						{user.includeInStats
							? adminStrings.usersExcludeFromStats
							: adminStrings.usersIncludeInStats}
					</Button>
				</form>
			</div>
		{/if}
	</div>

	{#if user.role !== 'author'}
		<div
			class="flex flex-col gap-2 border-t border-border/50 pt-2 sm:flex-row sm:items-center sm:justify-between"
		>
			<AdminUserSourceBadges summary={user.subscription} timecodeAccess={user.timecodeAccess} />
			<AdminUserActions {user} {currentUserRole} {handlers} />
		</div>
	{/if}
</div>
