<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		replyToId: string | null;
		replyToName?: string | null;
		replyToBody?: string | null;
		onScroll: (id: string | null) => void;
	}

	let { replyToId, replyToName, replyToBody, onScroll }: Props = $props();
</script>

<button
	type="button"
	class="reply-preview mb-1.5 w-full rounded-lg border-l-2 border-primary/60 bg-background/30 px-2 py-1 text-left transition hover:bg-muted/40"
	onclick={() => onScroll(replyToId)}
>
	<p class="text-[9px] font-semibold text-primary">
		{replyToName ?? strings.broadcasts.messageFallback}
	</p>
	<p class="reply-preview-body text-[9px] whitespace-pre-wrap text-muted-foreground">
		{replyToBody ?? ''}
	</p>
</button>

<style>
	.reply-preview {
		max-height: 3.5rem;
		overflow: hidden;
	}
	.reply-preview-body {
		display: block;
		height: 1.05rem;
		overflow: hidden;
		line-height: 1.05rem;
	}
</style>
