<script lang="ts">
	import type { Snippet } from 'svelte';
	import { BookOpen } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';

	interface Props {
		icon: Snippet;
		title: string;
		description: string;
		actionLabel: string;
		actionHref: string;
	}

	let { icon, title, description, actionLabel, actionHref }: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center backdrop-blur-xs"
>
	<div
		class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
	>
		{@render icon()}
	</div>
	<h2 class="text-lg font-semibold text-foreground">{title}</h2>
	<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">{description}</p>
	<Button href={actionHref} class="mt-6 gap-2">
		<BookOpen class="h-4 w-4" />
		<span>{actionLabel}</span>
	</Button>
</div>
