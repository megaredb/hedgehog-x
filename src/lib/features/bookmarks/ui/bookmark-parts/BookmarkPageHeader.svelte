<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		subtitle: string;
		icon: Snippet;
		actions?: Snippet;
	}

	let { title, subtitle, icon, actions }: Props = $props();
</script>

<div class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
	<div class="flex items-center gap-3">
		<div
			class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm"
		>
			{@render icon()}
		</div>
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
			<p class="text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
		</div>
	</div>
	{@render actions?.()}
</div>
