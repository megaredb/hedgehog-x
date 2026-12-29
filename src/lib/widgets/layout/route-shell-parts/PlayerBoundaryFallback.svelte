<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	import { Button } from '$lib/shared/ui/button';
	import FloatingNotice from './FloatingNotice.svelte';

	let {
		error,
		reset,
		class: className = ''
	}: { error: unknown; reset: () => void; class?: string } = $props();
</script>

<FloatingNotice
	class={cn(
		'fixed inset-x-3 bottom-3 z-50 flex items-center justify-between gap-3 border-destructive/30 px-4 py-2.5 text-xs',
		className
	)}
	role="alert"
	title={error instanceof Error ? error.message : undefined}
>
	<span>Произошла ошибка аудиоплеера.</span>
	<Button size="sm" variant="outline" onclick={reset}>Перезапустить</Button>
</FloatingNotice>
