<script lang="ts">
	import { fade } from 'svelte/transition';
	import { CheckCircle2 } from '@lucide/svelte';

	let { message }: { message: string } = $props();
</script>

<div
	transition:fade={{ duration: 150 }}
	role="status"
	aria-live="polite"
	class="fixed right-6 bottom-24 z-50 flex items-center gap-2 rounded-xl border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-xl backdrop-blur-md"
>
	<CheckCircle2 class="size-4 shrink-0 text-success-500" />
	<span>{message}</span>
</div>
