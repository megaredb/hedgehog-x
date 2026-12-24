<script lang="ts">
	import { Quote } from '@lucide/svelte';

	let { note }: { note: string } = $props();
</script>

<!-- Quote / Note -->
<blockquote
	class="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed text-foreground italic"
>
	<Quote class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
	<p class="break-words whitespace-pre-wrap">{note}</p>
</blockquote>
