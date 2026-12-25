<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Image as ImageIcon, Plus, Radio, RefreshCw } from '@lucide/svelte';

	let { syncAction = '?/syncBroadcasts' }: { syncAction?: string } = $props();
</script>

<header class="flex flex-wrap items-end justify-between gap-3 xl:flex-nowrap">
	<div class="min-w-0">
		<div class="flex items-center gap-2">
			<Radio class="h-5 w-5 text-primary" />
			<h1 class="text-2xl font-bold tracking-tight">{adminStrings.broadcastsTitle}</h1>
		</div>
		<!-- <p class="mt-1 text-sm text-muted-foreground">
			{adminStrings.broadcastsSubtitle}
		</p> -->
	</div>
	<div class="flex flex-wrap items-center gap-2">
		<form method="POST" action={syncAction} use:enhance>
			<Button type="submit" size="sm" variant="outline" class="gap-1.5">
				<RefreshCw class="h-4 w-4" /> Обновить статусы
			</Button>
		</form>
		<Button size="sm" variant="outline" class="gap-1.5" href={resolve('/admin/broadcasts/assets')}>
			<ImageIcon class="h-4 w-4" /> Реакции, стикеры и GIF
		</Button>
		<Button size="sm" class="gap-1.5" href={resolve('/admin/broadcasts/new')}>
			<Plus class="h-4 w-4" />
			{adminStrings.broadcastsNewBtn}
		</Button>
	</div>
</header>
