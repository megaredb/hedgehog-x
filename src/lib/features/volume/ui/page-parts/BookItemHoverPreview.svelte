<script lang="ts">
	import type { Component } from 'svelte';
	import { ChevronDown } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import BookCardBase from './BookCardBase.svelte';
	import BookMetricBadges from './BookMetricBadges.svelte';
	import type { VolumePopupPlacement } from './book-page';

	interface Metric {
		label: string;
		value: number;
		icon: Component;
		tone: string;
	}

	interface Props {
		itemKey: string;
		eyebrow: string;
		details?: readonly string[];
		title: string;
		description?: string | null;
		metrics: readonly Metric[];
		durationLabel?: string | null;
		statusLabel?: string | null;
		placement?: VolumePopupPlacement | null;
		drawerOpen?: boolean;
		onDrawerClose?: () => void;
		onHoverEnter?: () => void;
		onHoverLeave?: () => void;
	}

	let {
		itemKey,
		eyebrow,
		details = [],
		title,
		description = null,
		metrics,
		durationLabel = null,
		statusLabel = null,
		placement = null,
		drawerOpen = false,
		onDrawerClose,
		onHoverEnter,
		onHoverLeave
	}: Props = $props();

	let expanded = $state(false);
	const descriptionId = $props.id();

	$effect(() => {
		void itemKey;
		expanded = false;
	});

	const detailLine = $derived([eyebrow, ...details.filter(Boolean)].join(' · '));
</script>

{#snippet previewContent(showHeader: boolean)}
	{#if showHeader}
		<div
			class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
		>
			<span>{eyebrow}</span>
			{#each details.filter(Boolean) as detail (detail)}
				<span class="tracking-normal normal-case">· {detail}</span>
			{/each}
		</div>
		<h2 class="mt-1.5 text-xl leading-tight font-bold tracking-tight">{title}</h2>
	{/if}
	<BookMetricBadges {metrics} {durationLabel} {statusLabel} />
	{#if description}
		<p
			id={descriptionId}
			class="mt-3 text-sm leading-relaxed text-muted-foreground"
			class:line-clamp-5={!expanded}
		>
			{description}
		</p>
		<button
			type="button"
			class="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-expanded={expanded}
			aria-controls={descriptionId}
			onclick={() => (expanded = !expanded)}
		>
			{expanded ? strings.books.previewCollapseDescription : strings.books.previewExpandDescription}
			<ChevronDown
				class="size-3.5 transition-transform {expanded ? 'rotate-180' : ''}"
				aria-hidden="true"
			/>
		</button>
	{/if}
{/snippet}

{#if drawerOpen}
	<BottomDrawer
		open={drawerOpen}
		{title}
		description={detailLine}
		onCloseRequest={onDrawerClose ?? (() => {})}
		onResizeClose={onDrawerClose}
	>
		<div class="pb-1">
			{@render previewContent(false)}
		</div>
	</BottomDrawer>
{:else if placement}
	<BookCardBase
		preview
		role="dialog"
		aria-label={title}
		style={`left: ${placement.left}px; top: ${placement.top}px; width: ${placement.width}px`}
		class="pointer-events-auto"
		onpointerenter={() => onHoverEnter?.()}
		onpointerleave={() => onHoverLeave?.()}
	>
		{@render previewContent(true)}
	</BookCardBase>
{/if}
