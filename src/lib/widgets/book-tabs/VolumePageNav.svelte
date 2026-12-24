<script lang="ts">
	import {
		Bookmark as BookmarkIcon,
		Headphones,
		Image as ImageIcon,
		MessageSquare
	} from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import * as Tabs from '$lib/shared/ui/tabs';
	import type { VolumeVersionOption } from '$lib/features/volume/model';

	interface Props {
		chaptersCount: number;
		bookmarksCount: number;
		versionOptions: readonly VolumeVersionOption[];
		selectedVersionId?: string;
	}

	let {
		chaptersCount,
		bookmarksCount,
		versionOptions,
		selectedVersionId = $bindable('default')
	}: Props = $props();

	function handleVersionChange(versionId: string) {
		if (versionId === selectedVersionId) return;
		selectedVersionId = versionId;
	}

	const tabs = $derived([
		{
			value: 'chapters' as const,
			label: strings.volume.chaptersTab + ' (' + chaptersCount + ')',
			icon: Headphones
		},
		{
			value: 'bookmarks' as const,
			label: strings.volume.bookmarksTab + ' (' + bookmarksCount + ')',
			icon: BookmarkIcon
		},
		{
			value: 'illustrations' as const,
			label: strings.volume.illustrationsTab,
			icon: ImageIcon
		},
		{
			value: 'comments' as const,
			label: strings.volume.commentsTab,
			icon: MessageSquare
		}
	]);
</script>

<div class="mb-5 flex flex-col gap-2.5 lg:flex-row lg:items-center">
	<Tabs.List
		class="order-1 grid w-full grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1 group-data-horizontal/tabs:h-auto sm:grid-cols-4 sm:group-data-horizontal/tabs:h-10 lg:order-1 lg:flex-1"
	>
		{#each tabs as tab (tab.value)}
			{@const Icon = tab.icon}
			<Tabs.Trigger
				value={tab.value}
				class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
			>
				<Icon class="h-4 w-4 shrink-0" />
				<span class="truncate">{tab.label}</span>
			</Tabs.Trigger>
		{/each}
	</Tabs.List>

	{#if versionOptions.length > 1}
		<div
			class="order-2 flex w-full items-center gap-1 rounded-xl border border-border/60 bg-card/60 p-1 lg:order-2 lg:w-auto lg:shrink-0"
			role="radiogroup"
			aria-label={strings.books.voiceVersionAria}
		>
			{#each versionOptions as version (version.id)}
				<button
					type="button"
					role="radio"
					aria-checked={selectedVersionId === version.id}
					class="min-h-10 flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:min-h-8 lg:flex-none {selectedVersionId ===
					version.id
						? 'bg-primary text-primary-foreground'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => handleVersionChange(version.id)}
					title={version.description}
				>
					{version.label}
				</button>
			{/each}
		</div>
	{/if}
</div>
