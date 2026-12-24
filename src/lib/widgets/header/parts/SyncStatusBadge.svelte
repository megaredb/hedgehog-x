<script lang="ts">
	let {
		variant,
		status,
		isSyncing,
		count,
		href = '',
		ariaLabel = ''
	}: {
		variant: 'inline' | 'header';
		status: string;
		isSyncing: boolean;
		count: number;
		href?: string;
		ariaLabel?: string;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#snippet indicator()}
	{#if isSyncing}
		<span class="h-1.5 w-1.5 animate-ping rounded-full bg-primary"></span>
	{:else if count > 0}
		<span>{count}</span>
	{:else}
		<span class="h-1.5 w-1.5 rounded-full bg-destructive"></span>
	{/if}
{/snippet}

{#if variant === 'inline'}
	<span
		class="ml-auto inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold {status ===
		'error'
			? 'bg-destructive/15 text-destructive'
			: 'bg-primary/15 text-primary'}"
		title="Состояние синхронизации"
	>
		{@render indicator()}
	</span>
{:else}
	<a
		{href}
		aria-label={ariaLabel}
		class="inline-flex h-8 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold max-sm:min-h-11 {status ===
		'error'
			? 'border-destructive/30 bg-destructive/10 text-destructive'
			: 'border-primary/30 bg-primary/10 text-primary'}"
	>
		{@render indicator()}
	</a>
{/if}
