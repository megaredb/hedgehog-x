<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { ExternalLink } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { commentsEdgePadding } from './telegramComments';

	let { directUrl, edgeToEdge = false }: { directUrl: string; edgeToEdge?: boolean } = $props();
</script>

<div class="flex justify-end {commentsEdgePadding(edgeToEdge)}">
	<a
		href={directUrl}
		target="_blank"
		rel="noopener noreferrer"
		class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
	>
		<span>{strings.comments.openInTelegram}</span>
		<ExternalLink class="h-3 w-3" />
	</a>
</div>
