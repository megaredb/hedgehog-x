<script lang="ts">
	import { Clapperboard } from '@lucide/svelte';
	import { gifPackCover, type BroadcastGifPack } from '$lib/entities/broadcast';
	import EmojiPickerGifTile from './EmojiPickerGifTile.svelte';
	import EmojiPickerPackButton from './EmojiPickerPackButton.svelte';
	import PickerSectionLabel from './PickerSectionLabel.svelte';
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';
	import {
		emojiPickerListClass,
		gifPickerEntries,
		recentGifEntries,
		scrollPickerListTo,
		searchGifEntries
	} from './emojiPickerData';

	interface Props {
		query: string;
		gifPacks: BroadcastGifPack[];
		recentGifIds: string[];
		sending: boolean;
		assetError: string;
		activePackId?: string | null;
		inline?: boolean;
		onSend: (id: string) => void;
	}

	let {
		query,
		gifPacks,
		recentGifIds,
		sending,
		assetError,
		activePackId = $bindable(null),
		inline = false,
		onSend
	}: Props = $props();

	let listEl = $state<HTMLDivElement | null>(null);
	const entries = $derived(gifPickerEntries(gifPacks));
	const searchGifs = $derived(searchGifEntries(entries, query));
	const recentGifs = $derived(recentGifEntries(entries, recentGifIds));

	$effect(() => {
		void query;
		if (listEl) listEl.scrollTop = 0;
	});

	function jumpToPack(id: string) {
		activePackId = id;
		scrollPickerListTo(
			listEl,
			listEl?.querySelector<HTMLElement>(`[data-gif-pack="${id}"]`) ?? null
		);
	}
</script>

{#if !query.trim() && gifPacks.length > 0}
	<div class="mb-2 flex flex-wrap gap-1.5" data-slot="gif-pack-icons">
		{#each gifPacks as pack (pack.id)}
			{@const cover = gifPackCover(pack)}
			<EmojiPickerPackButton
				title={pack.title}
				active={activePackId === pack.id}
				onJump={() => jumpToPack(pack.id)}
			>
				{#if cover}
					<video src={cover.mediaUrl} class="h-9 w-9 object-cover" autoplay loop muted playsinline
					></video>
				{:else}<Clapperboard class="h-4 w-4 text-muted-foreground" />{/if}
			</EmojiPickerPackButton>
		{/each}
	</div>
{/if}
<div bind:this={listEl} class={emojiPickerListClass(inline)}>
	{#if query.trim()}
		{#if searchGifs.length === 0}
			<Empty class="flex-none py-6">
				<EmptyDescription class="text-xs">Ничего не найдено</EmptyDescription>
			</Empty>
		{:else}
			<PickerSectionLabel label="Результаты поиска" />
			<div class="grid grid-cols-2 gap-1.5" data-slot="gif-search-results">
				{#each searchGifs as entry (entry.gif.id)}
					<EmojiPickerGifTile gif={entry.gif} disabled={sending} onPick={onSend} />
				{/each}
			</div>
		{/if}
	{:else if gifPacks.length === 0}
		<Empty class="flex-none py-6">
			<EmptyDescription class="text-xs">GIF пока не настроены</EmptyDescription>
		</Empty>
	{:else}
		{#if recentGifs.length > 0}
			<PickerSectionLabel label="Недавние" recent />
			<div class="mb-3 grid grid-cols-2 gap-1.5" data-slot="recent-gifs">
				{#each recentGifs as entry (entry.gif.id)}
					<EmojiPickerGifTile gif={entry.gif} disabled={sending} onPick={onSend} />
				{/each}
			</div>
		{/if}
		{#each gifPacks as pack (pack.id)}
			<section class="mb-4 last:mb-0" data-gif-pack={pack.id}>
				<div class="mb-1.5 flex items-center gap-1.5 px-1">
					<h3 class="truncate text-[11px] font-semibold">{pack.title}</h3>
					<span class="text-[9px] text-muted-foreground">{pack.gifs.length} шт.</span>
				</div>
				{#if pack.gifs.length === 0}
					<Empty class="flex-none py-3">
						<EmptyDescription class="text-[10px]">В наборе пока нет GIF</EmptyDescription>
					</Empty>
				{:else}
					<div class="grid grid-cols-2 gap-1.5">
						{#each pack.gifs as gif (gif.id)}
							<EmojiPickerGifTile {gif} disabled={sending} onPick={onSend} />
						{/each}
					</div>
				{/if}
			</section>
		{/each}
	{/if}
	{#if assetError}<p class="mt-1 px-1 text-[10px] text-destructive" role="alert">
			{assetError}
		</p>{/if}
</div>
