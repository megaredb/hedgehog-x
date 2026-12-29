<script lang="ts">
	import {
		EMOJI_GROUPS,
		emojiPickerListClass,
		scrollPickerListTo,
		searchEmojiEntries
	} from './emojiPickerData';
	import EmojiPickerEmojiGrid from './EmojiPickerEmojiGrid.svelte';
	import PickerSectionLabel from './PickerSectionLabel.svelte';
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';

	interface Props {
		query: string;
		recentEmojis: string[];
		activeGroup?: string;
		inline?: boolean;
		onPick: (emoji: string) => void;
	}

	let {
		query,
		recentEmojis,
		activeGroup = $bindable('faces'),
		inline = false,
		onPick
	}: Props = $props();

	let listEl = $state<HTMLDivElement | null>(null);
	const visibleBySearch = $derived(searchEmojiEntries(query));
	const showRecents = $derived(!query.trim() && recentEmojis.length > 0);
	const emojiEntries = $derived(
		EMOJI_GROUPS.map((group) => ({
			group,
			emojis: group.entries.map((entry) => entry.emoji)
		}))
	);

	$effect(() => {
		void query;
		if (listEl) listEl.scrollTop = 0;
	});

	function jumpToCategory(id: string) {
		activeGroup = id;
		scrollPickerListTo(
			listEl,
			listEl?.querySelector<HTMLElement>(`[data-emoji-category="${id}"]`) ?? null
		);
	}
</script>

{#if !query.trim()}
	<div class="mb-2 flex items-center gap-1">
		{#each EMOJI_GROUPS as group (group.id)}
			<button
				type="button"
				class="flex h-8 flex-1 items-center justify-center rounded-lg text-base transition {activeGroup ===
				group.id
					? 'bg-muted'
					: 'opacity-60 hover:bg-muted hover:opacity-100'}"
				onclick={() => jumpToCategory(group.id)}
				aria-label={group.label}
				aria-pressed={activeGroup === group.id}>{group.icon}</button
			>
		{/each}
	</div>
{/if}
<div bind:this={listEl} class={emojiPickerListClass(inline)}>
	{#if query.trim()}
		{#if visibleBySearch.length === 0}
			<Empty class="flex-none py-6">
				<EmptyDescription class="text-xs">Ничего не найдено</EmptyDescription>
			</Empty>
		{:else}
			<EmojiPickerEmojiGrid entries={visibleBySearch.map((entry) => entry.emoji)} {onPick} />
		{/if}
	{:else}
		{#if showRecents}
			<PickerSectionLabel label="Недавние" recent />
			<EmojiPickerEmojiGrid entries={recentEmojis} {onPick} className="mb-2" slot="recent-emojis" />
		{/if}
		{#each emojiEntries as { group, emojis } (group.id)}
			<section class="mb-3 last:mb-0" data-emoji-category={group.id}>
				<PickerSectionLabel label={group.label} />
				<EmojiPickerEmojiGrid entries={emojis} {onPick} />
			</section>
		{/each}
	{/if}
</div>
