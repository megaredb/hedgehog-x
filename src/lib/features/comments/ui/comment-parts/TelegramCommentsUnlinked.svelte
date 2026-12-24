<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { ExternalLink, MessageSquare } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import CommentsNotice from './CommentsNotice.svelte';

	let { edgeToEdge = false }: { edgeToEdge?: boolean } = $props();
</script>

<CommentsNotice
	icon={MessageSquare}
	title={strings.comments.unlinkedTitle}
	description={strings.comments.unlinkedDesc}
	{edgeToEdge}
>
	{#snippet actions()}
		<Button
			variant="outline"
			size="sm"
			class="mt-4 gap-2"
			href="https://t.me/hedgehogincoverlord"
			target="_blank"
			rel="noopener noreferrer"
		>
			<span>{strings.comments.goToTelegramChannel}</span>
			<ExternalLink class="h-3.5 w-3.5" />
		</Button>
	{/snippet}
</CommentsNotice>
