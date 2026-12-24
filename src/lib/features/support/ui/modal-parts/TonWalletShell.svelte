<script lang="ts">
	import type { Snippet } from 'svelte';
	import { TonIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';

	let { error = '', children }: { error?: string; children: Snippet } = $props();
</script>

<div
	class="relative overflow-hidden rounded-xl border border-info-200/80 bg-gradient-to-br from-info-50 via-white to-slate-50 p-4 shadow-[0_18px_50px_rgba(14,116,144,0.10)] dark:border-info-400/20 dark:from-info-950/95 dark:via-slate-950 dark:to-slate-950 dark:shadow-[0_18px_50px_rgba(0,0,0,0.22)]"
	title={strings.support.tonHttpsTooltip}
>
	<div
		class="pointer-events-none absolute -top-20 -right-16 h-52 w-52 rounded-full bg-info-400/15 blur-3xl dark:bg-info-500/20"
	></div>

	<div class="relative flex min-w-0 items-center gap-3">
		<div
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-info-400 to-info-700 text-white shadow-[0_8px_24px_rgba(0,152,234,0.28)] ring-1 ring-info-900/10 dark:ring-white/20"
		>
			<TonIcon size={22} />
		</div>

		{@render children()}
	</div>

	{#if error}
		<p class="relative mt-2 text-xs leading-relaxed text-destructive">{error}</p>
	{/if}
</div>
