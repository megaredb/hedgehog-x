<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import LayerBadge from './LayerBadge.svelte';
	import type { DecomposeNodeView } from './types';

	interface Props {
		node: DecomposeNodeView;
		onpart?: (partId: string) => void;
	}

	let { node, onpart }: Props = $props();
</script>

{#snippet content()}
	{#if node.layer}<LayerBadge layer={node.layer} />{/if}
	<span class="min-w-0 truncate font-semibold">{node.label}</span>
	<code class="shrink-0 text-[10px] text-muted-foreground">{node.id}</code>
{/snippet}

{#if node.kind === 'manifest' && node.href}
	<a
		href={node.href}
		class="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 text-[11px] text-foreground no-underline transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
		title={`Открыть манифест ${node.id}`}
	>
		{@render content()}
	</a>
{:else if node.kind === 'part' && onpart}
	<button
		type="button"
		onclick={() => {
			if (onpart) onpart(node.id);
		}}
		class="inline-flex max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 text-left text-[11px] text-foreground transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
		title="Открыть карточку части на вкладке «Части»"
	>
		{@render content()}
	</button>
{:else}
	<span
		class="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 text-[11px] text-foreground"
	>
		{@render content()}
	</span>
{/if}
