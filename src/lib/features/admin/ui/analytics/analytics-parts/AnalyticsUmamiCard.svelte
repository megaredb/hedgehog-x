<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { ExternalLink } from '@lucide/svelte';

	let {
		isUmamiConfigured,
		umamiHost = null
	}: { isUmamiConfigured: boolean; umamiHost?: string | null } = $props();

	const docsLink = 'https://umami.is/docs';
</script>

<Card class="border-border/40 bg-card/40">
	<CardContent class="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
		<div class="space-y-1">
			<p class="text-sm font-semibold">{adminStrings.analyticsUmamiExternalTitle}</p>
			<p class="text-xs text-muted-foreground">
				{#if isUmamiConfigured}
					{adminStrings.analyticsUmamiConnectedDesc}
				{:else}
					{adminStrings.analyticsUmamiDocsDescPrefix}<code>PUBLIC_UMAMI_WEBSITE_ID</code
					>{adminStrings.analyticsUmamiDocsDescMiddle}<code>.env</code>.
				{/if}
			</p>
		</div>
		<a
			href={isUmamiConfigured && umamiHost ? umamiHost : docsLink}
			target="_blank"
			rel="external noopener noreferrer"
			class="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
		>
			{isUmamiConfigured
				? adminStrings.analyticsUmamiControlPanel
				: adminStrings.analyticsUmamiDocs}
			<ExternalLink class="h-3.5 w-3.5" />
		</a>
	</CardContent>
</Card>
