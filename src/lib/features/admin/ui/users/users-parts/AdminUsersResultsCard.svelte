<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import type { PresenceUserState } from '$lib/shared/lib/presence';
	import AdminUserCard from './AdminUserCard.svelte';
	import type { AdminUserHandlers, UserRow } from './users-page';
	import type { AdminUsersPageData } from '$lib/server/admin-users-page';

	let {
		users,
		liveUsers,
		currentUserId,
		currentUserRole,
		pagination,
		handlers,
		onPageChange
	}: {
		users: UserRow[];
		liveUsers: Record<string, PresenceUserState>;
		currentUserId: string;
		currentUserRole: string;
		pagination: AdminUsersPageData['pagination'];
		handlers: AdminUserHandlers;
		onPageChange: (page: number) => void;
	} = $props();
</script>

<Card id="users-results" class="scroll-mt-24 border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="text-base">{adminStrings.usersTitle} ({pagination.totalItems})</CardTitle>
	</CardHeader>
	<CardContent class="space-y-2">
		{#if users.length === 0}
			<div class="py-10 text-center text-sm text-muted-foreground">
				{adminStrings.usersEmptyFiltered}
			</div>
		{:else}
			{#each users as item (item.id)}
				<AdminUserCard
					user={item}
					presence={liveUsers[item.id] ?? null}
					isSelf={item.id === currentUserId}
					{currentUserRole}
					{handlers}
				/>
			{/each}
		{/if}

		{#if pagination.totalItems > pagination.pageSize}
			<PaginationBar
				totalItems={pagination.totalItems}
				page={pagination.currentPage}
				pageSize={pagination.pageSize}
				{onPageChange}
			/>
		{/if}
	</CardContent>
</Card>
