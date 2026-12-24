<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { ExternalLink, Radio } from '@lucide/svelte';

	let {
		isUmamiConfigured,
		umamiHost = null
	}: { isUmamiConfigured: boolean; umamiHost?: string | null } = $props();
</script>

<header class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
	<div>
		<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{adminStrings.analyticsTitle}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			{adminStrings.analyticsSubtitle}
		</p>
	</div>

	<div class="flex items-center gap-2">
		{#if isUmamiConfigured}
			<Badge variant="secondary" class="border-success-500/30 bg-success-500/10 text-success-500">
				<Radio class="mr-1.5 h-3.5 w-3.5 animate-pulse" />
				{adminStrings.analyticsUmamiActive}
			</Badge>
			{#if umamiHost}
				<a
					href={umamiHost}
					target="_blank"
					rel="external noopener noreferrer"
					class="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
				>
					{adminStrings.analyticsUmamiPanel}
					<ExternalLink class="h-3 w-3" />
				</a>
			{/if}
		{:else}
			<Badge variant="outline" class="border-warning-500/30 bg-warning-500/10 text-warning-500">
				{adminStrings.analyticsUmamiNotConfigured}
			</Badge>
		{/if}
	</div>
</header>
