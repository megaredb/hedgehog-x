<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
</script>

<div class="space-y-6">
	<a
		class="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
		href={resolve('/admin/users')}
	>
		<ArrowLeft class="h-3.5 w-3.5" />
		{adminStrings.integrationsBackToUsers}
	</a>

	<header>
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.integrationsTitle}</h1>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			{adminStrings.integrationsSubtitle}
		</p>
	</header>
</div>
