<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';

	let { class: className = '' }: { class?: string } = $props();
</script>

<div
	class={cn(
		'pointer-events-none fixed inset-x-0 top-0 z-200 h-0.5 overflow-hidden bg-primary/15',
		className
	)}
	aria-hidden="true"
>
	<div class="h-full w-1/3 animate-[route-progress_1.2s_ease-in-out_infinite] bg-primary"></div>
</div>
