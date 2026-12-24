<script lang="ts">
	import { CircleCheck, Info, TriangleAlert, X } from '@lucide/svelte';

	type Tone = 'success' | 'error' | 'info' | 'warning';

	let { tone = 'success', text = '' }: { tone?: Tone; text: string } = $props();

	const toneClass: Record<Tone, string> = {
		success: 'border-success-500/30 text-success-600 dark:text-success-400',
		error: 'border-destructive/30 text-destructive',
		info: 'border-info-500/30 text-info-600 dark:text-info-400',
		warning: 'border-warning-500/30 text-warning-600 dark:text-warning-400'
	};
</script>

<div
	class="flex max-w-sm items-start gap-2 rounded-xl border bg-background p-3 text-sm shadow-lg {toneClass[
		tone
	]}"
	role={tone === 'error' ? 'alert' : 'status'}
>
	{#if tone === 'error'}
		<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
	{:else if tone === 'warning'}
		<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
	{:else if tone === 'info'}
		<Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
	{:else}
		<CircleCheck class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
	{/if}
	<p class="min-w-0 flex-1">{text}</p>
	<button
		type="button"
		class="shrink-0 rounded-md p-0.5 text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
		aria-label="Скрыть уведомление"
	>
		<X class="h-3.5 w-3.5" />
	</button>
</div>
