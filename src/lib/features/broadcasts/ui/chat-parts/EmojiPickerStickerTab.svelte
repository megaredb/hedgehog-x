<script lang="ts">
	import { Sticker } from '@lucide/svelte';
	import { stickerPackCover, type BroadcastStickerPack } from '$lib/entities/broadcast';
	import BroadcastStickerMedia from '../BroadcastStickerMedia.svelte';
	import EmojiPickerPackButton from './EmojiPickerPackButton.svelte';
	import EmojiPickerStickerTile from './EmojiPickerStickerTile.svelte';
	import PickerSectionLabel from './PickerSectionLabel.svelte';
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';
	import {
		emojiPickerListClass,
		recentStickerEntries,
		scrollPickerListTo,
		searchStickerEntries,
		stickerPickerEntries
	} from './emojiPickerData';

	interface Props {
		query: string;
		stickerPacks: BroadcastStickerPack[];
		recentStickerIds: string[];
		sending: boolean;
		assetError: string;
		activePackId?: string | null;
		inline?: boolean;
		onSend: (id: string) => void;
	}

	let {
		query,
		stickerPacks,
		recentStickerIds,
		sending,
		assetError,
		activePackId = $bindable(null),
		inline = false,
		onSend
	}: Props = $props();

	let listEl = $state<HTMLDivElement | null>(null);
	const entries = $derived(stickerPickerEntries(stickerPacks));
	const searchStickers = $derived(searchStickerEntries(entries, query));
	const recentStickers = $derived(recentStickerEntries(entries, recentStickerIds));

	$effect(() => {
		void query;
		if (listEl) listEl.scrollTop = 0;
	});

	function jumpToPack(id: string) {
		activePackId = id;
		scrollPickerListTo(
			listEl,
			listEl?.querySelector<HTMLElement>(`[data-sticker-pack="${id}"]`) ?? null
		);
	}
</script>

{#if !query.trim() && stickerPacks.length > 0}
	<div class="mb-2 flex flex-wrap gap-1.5" data-slot="sticker-pack-icons">
		{#each stickerPacks as pack (pack.id)}
			{@const cover = stickerPackCover(pack)}
			<EmojiPickerPackButton
				title={pack.title}
				active={activePackId === pack.id}
				onJump={() => jumpToPack(pack.id)}
			>
				{#if cover}
					<BroadcastStickerMedia
						mediaUrl={cover.mediaUrl}
						mediaType={cover.mediaType}
						alt=""
						class="h-9 w-9 object-contain"
					/>
				{:else}<Sticker class="h-4 w-4 text-muted-foreground" />{/if}
			</EmojiPickerPackButton>
		{/each}
	</div>
{/if}
<div bind:this={listEl} class={emojiPickerListClass(inline)}>
	{#if query.trim()}
		{#if searchStickers.length === 0}
			<Empty class="flex-none py-6">
				<EmptyDescription class="text-xs">Ничего не найдено</EmptyDescription>
			</Empty>
		{:else}
			<PickerSectionLabel label="Результаты поиска" />
			<div class="grid grid-cols-4 gap-1" data-slot="sticker-search-results">
				{#each searchStickers as entry (entry.sticker.id)}
					<EmojiPickerStickerTile
						sticker={entry.sticker}
						packTitle={entry.pack.title}
						disabled={sending}
						onPick={onSend}
					/>
				{/each}
			</div>
		{/if}
	{:else if stickerPacks.length === 0}
		<Empty class="flex-none py-6">
			<EmptyDescription class="text-xs">Стикеры пока не настроены</EmptyDescription>
		</Empty>
	{:else}
		{#if recentStickers.length > 0}
			<PickerSectionLabel label="Недавние" recent />
			<div class="mb-3 grid grid-cols-4 gap-1" data-slot="recent-stickers">
				{#each recentStickers as entry (entry.sticker.id)}
					<EmojiPickerStickerTile
						sticker={entry.sticker}
						packTitle={entry.pack.title}
						disabled={sending}
						onPick={onSend}
					/>
				{/each}
			</div>
		{/if}
		{#each stickerPacks as pack (pack.id)}
			<section class="mb-4 last:mb-0" data-sticker-pack={pack.id}>
				<div class="mb-1.5 flex items-center gap-1.5 px-1">
					<h3 class="truncate text-[11px] font-semibold">{pack.title}</h3>
					<span class="text-[9px] text-muted-foreground">{pack.stickers.length} шт.</span>
				</div>
				{#if pack.stickers.length === 0}
					<Empty class="flex-none py-3">
						<EmptyDescription class="text-[10px]">В наборе пока нет стикеров</EmptyDescription>
					</Empty>
				{:else}
					<div class="grid grid-cols-4 gap-1">
						{#each pack.stickers as sticker (sticker.id)}
							<EmojiPickerStickerTile
								{sticker}
								packTitle={pack.title}
								disabled={sending}
								onPick={onSend}
							/>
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
