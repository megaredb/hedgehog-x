<script lang="ts">
	import type { BroadcastSticker } from '$lib/entities/broadcast';
	import BroadcastStickerMedia from '$lib/features/broadcasts/ui/BroadcastStickerMedia.svelte';
	import { Star, Trash2 } from '@lucide/svelte';
	import { stickerIsVisible } from './asset-models';

	interface Props {
		sticker: BroadcastSticker;
		packTitle: string;
		coverStickerId: string | null;
		busy: boolean;
		onsetcover: (stickerId: string) => void;
		ontoggle: (stickerId: string, active: boolean) => void;
		ondelete: (stickerId: string) => void;
	}

	let { sticker, packTitle, coverStickerId, busy, onsetcover, ontoggle, ondelete }: Props =
		$props();

	const isCover = $derived(coverStickerId === sticker.id);
	const removed = $derived(Boolean(sticker.sourceRemovedAt));
	const visible = $derived(stickerIsVisible(sticker));
</script>

<div
	class="flex flex-col rounded-xl border border-border/50 bg-muted/20 p-2 {visible
		? ''
		: 'opacity-55'}"
>
	<div class="flex h-24 items-center justify-center rounded-lg bg-background/30">
		<BroadcastStickerMedia
			mediaUrl={sticker.mediaUrl}
			mediaType={sticker.mediaType}
			alt={packTitle}
			class="h-24 w-24 object-contain"
		/>
	</div>
	<div class="mt-1.5 flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
		<span>{sticker.mediaType}</span>
		<span>{sticker.emoji ?? ''}</span>
	</div>
	{#if sticker.sourceRemovedAt}
		<p class="mt-1 text-[10px] text-destructive">Стикера больше нет в Telegram</p>
	{/if}
	<div class="mt-1.5 grid grid-cols-2 gap-1">
		<button
			type="button"
			class="col-span-2 flex h-6 items-center justify-center gap-1 rounded-md border px-1 text-[10px] transition {isCover
				? 'border-primary bg-primary/15 text-primary'
				: 'border-border/60 hover:bg-muted'}"
			onclick={() => onsetcover(sticker.id)}
			disabled={busy || isCover || removed}
			aria-label={isCover ? 'Иконка набора' : 'Сделать иконкой набора'}
		>
			<Star class="h-3 w-3" />
			{isCover ? 'Иконка' : 'Иконкой'}
		</button>
		<button
			type="button"
			class="h-6 rounded-md border border-border/60 px-1 text-[10px] hover:bg-muted disabled:opacity-40"
			onclick={() => ontoggle(sticker.id, !sticker.isActive)}
			disabled={busy || removed}
			aria-label={removed
				? 'Стикер отсутствует в Telegram'
				: sticker.isActive
					? 'Скрыть стикер'
					: 'Показать стикер'}
			>{removed ? 'Нет в TG' : sticker.isActive ? 'Скрыть' : 'Показать'}</button
		>
		<button
			type="button"
			class="flex h-6 items-center justify-center rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-40"
			onclick={() => ondelete(sticker.id)}
			disabled={busy}
			aria-label="Удалить стикер"><Trash2 class="h-3 w-3" /></button
		>
	</div>
</div>
