<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { Layers } from '@lucide/svelte';
	import { decomposeHref } from './links';
	import type { DecomposeKind } from './types';

	interface Props {
		kind: DecomposeKind;
		id: string;
		label?: string;
		/** Icon-only button for tight toolbars. */
		compact?: boolean;
		class?: string;
	}

	let { kind, id, label = 'Разложить', compact = false, class: className = '' }: Props = $props();
</script>

<a
	href={decomposeHref(kind, id)}
	class="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] leading-none font-semibold text-foreground no-underline transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring {className}"
	title={`Разложить: ${kind}/${id} — живой виджет, части и связи`}
	aria-label={compact ? `Разложить: ${kind}/${id}` : undefined}
>
	<Layers class="size-3.5" aria-hidden="true" />
	{#if !compact}<span>{label}</span>{/if}
</a>
