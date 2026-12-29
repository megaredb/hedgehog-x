<script lang="ts">
	import { Loader2 } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { commentsEdgeMargin } from './telegramComments';

	let { edgeToEdge = false }: { edgeToEdge?: boolean } = $props();
</script>

<div
	class="flex items-center justify-center gap-2 rounded-xl border border-border/40 bg-muted/20 px-4 py-3 text-xs text-muted-foreground {commentsEdgeMargin(
		edgeToEdge
	)}"
>
	<Loader2 class="h-3.5 w-3.5 animate-spin" />
	<span>{strings.comments.loadingWidget}</span>
</div>
