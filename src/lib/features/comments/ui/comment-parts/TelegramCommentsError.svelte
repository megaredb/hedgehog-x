<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { ExternalLink, MessageSquare, RefreshCw } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import CommentsNotice from './CommentsNotice.svelte';

	let {
		directUrl = null,
		edgeToEdge = false,
		onRetry
	}: {
		directUrl?: string | null;
		edgeToEdge?: boolean;
		onRetry: () => void;
	} = $props();
</script>

<CommentsNotice
	icon={MessageSquare}
	title={strings.comments.blockedTitle}
	description={strings.comments.blockedDesc}
	{edgeToEdge}
>
	{#snippet actions()}
		<div class="mt-4 flex flex-wrap items-center justify-center gap-2">
			{#if directUrl}
				<Button
					variant="default"
					size="sm"
					class="gap-2"
					href={directUrl}
					target="_blank"
					rel="noopener noreferrer"
				>
					<span>{strings.comments.openInTelegram}</span>
					<ExternalLink class="h-3.5 w-3.5" />
				</Button>
			{/if}
			<Button variant="outline" size="sm" class="gap-1.5" onclick={onRetry}>
				<RefreshCw class="h-3.5 w-3.5" />
				<span>Повторить</span>
			</Button>
		</div>
	{/snippet}
</CommentsNotice>
