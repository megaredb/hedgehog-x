<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Badge } from '$lib/shared/ui/badge';
	import { resolve } from '$app/paths';
	import { Search, Settings2, Users, Wallet } from '@lucide/svelte';

	let { filteredTotalCount, totalUsers }: { filteredTotalCount: number; totalUsers: number } =
		$props();
</script>

<header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.usersTitle}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			{adminStrings.usersSubtitlePrefix}{filteredTotalCount}{adminStrings.usersSubtitleMiddle}{totalUsers}.
		</p>
	</div>
	<div class="flex flex-wrap gap-2 self-start">
		<Button href={resolve('/admin/subscriptions')} variant="outline" size="sm" class="gap-1">
			<Wallet class="h-3.5 w-3.5" />
			{adminStrings.usersTariffsBtn}
		</Button>
		<Button href={resolve('/admin/users/integrations')} variant="outline" size="sm" class="gap-1">
			<Settings2 class="h-3.5 w-3.5" />
			{adminStrings.configureSourcesBtn}
		</Button>
		<Button
			variant="default"
			size="sm"
			class="gap-1"
			onclick={() => document.getElementById('user-search')?.focus()}
		>
			<Search class="h-3.5 w-3.5" />
			{adminStrings.usersFindAndGrantBtn}
		</Button>
		<Badge variant="outline" class="gap-1 self-center font-mono text-[11px]">
			<Users class="h-3 w-3" />
			{filteredTotalCount} / {totalUsers}
		</Badge>
	</div>
</header>
