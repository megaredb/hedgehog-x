<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';

	let { r2Configured }: { r2Configured: boolean } = $props();
</script>

<header class="border-b border-border/40 bg-background/95">
	<div
		class="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-1.5 sm:px-6 sm:py-2"
	>
		<div class="flex min-w-0 items-center gap-2">
			<span class="truncate text-sm font-bold tracking-tight sm:text-base">{adminTitle()}</span>
			{#if r2Configured}
				<Badge
					variant="secondary"
					class="shrink-0 border-primary/20 bg-primary/10 px-2 py-0.5 text-xs text-primary"
				>
					<span class="hidden sm:inline">Cloudflare&nbsp;</span>R2
				</Badge>
			{:else}
				<Badge variant="destructive" class="shrink-0 px-2 py-0.5 text-xs">
					{adminStrings.r2NotConfigured}
				</Badge>
			{/if}
		</div>

		<Button
			href={resolve('/')}
			variant="outline"
			size="sm"
			class="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			<span>{adminStrings.toSiteBtn}</span>
		</Button>
	</div>
</header>
