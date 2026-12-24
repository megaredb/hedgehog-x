<script lang="ts">
	import { Card, CardContent, CardHeader } from '$lib/shared/ui/card';
	import { stickerPackCover, type BroadcastStickerPack } from '$lib/entities/broadcast';
	import AssetDragRegion from './AssetDragRegion.svelte';
	import AssetPackHeader from './AssetPackHeader.svelte';
	import AssetPackRenameForm from './AssetPackRenameForm.svelte';
	import AssetUploadPrompt from './AssetUploadPrompt.svelte';
	import StickerCard from './StickerCard.svelte';
	import StickerTelegramPanel from './StickerTelegramPanel.svelte';
	import { canDeleteStickerPack, canToggleStickerPack, stickerPackSummary } from './asset-models';

	interface Props {
		pack: BroadcastStickerPack;
		busy: boolean;
		/** Bound to the page so an unsaved rename survives tab switches. */
		title?: string;
		onrename: (event: SubmitEvent) => void;
		ontoggle: () => void;
		ondelete: () => void;
		onresumeimport: () => void;
		ontelegramimport: (url: string) => void;
		onpick: () => void;
		onfiles: (files: File[]) => void;
		onsetcover: (stickerId: string) => void;
		ontoggleitem: (stickerId: string, active: boolean) => void;
		ondeleteitem: (stickerId: string) => void;
	}

	let {
		pack,
		busy,
		title = $bindable(''),
		onrename,
		ontoggle,
		ondelete,
		onresumeimport,
		ontelegramimport,
		onpick,
		onfiles,
		onsetcover,
		ontoggleitem,
		ondeleteitem
	}: Props = $props();

	const cover = $derived(stickerPackCover(pack));
	const coverData = $derived(cover ? { url: cover.mediaUrl, mediaType: cover.mediaType } : null);
	const subtitle = $derived(stickerPackSummary(pack));
</script>

<AssetDragRegion
	label="Область добавления стикеров"
	dropText="Отпустите файлы, чтобы добавить стикеров"
	{onfiles}
>
	<Card>
		<CardHeader class="gap-3">
			<AssetPackHeader
				kind="sticker"
				title={pack.title}
				{subtitle}
				cover={coverData}
				badge={pack.source === 'telegram' ? 'Telegram' : null}
			/>
			<StickerTelegramPanel {pack} {busy} onresume={onresumeimport} onopen={ontelegramimport} />
			<AssetPackRenameForm
				action="renameStickerPack"
				packId={pack.id}
				inputId="sticker-pack-title"
				bind:title
				{busy}
				toggleLabel={pack.isActive ? 'Скрыть набор' : 'Показать набор'}
				toggleDisabled={!canToggleStickerPack(pack)}
				deleteDisabled={!canDeleteStickerPack(pack)}
				{onrename}
				{ontoggle}
				{ondelete}
			/>
		</CardHeader>
		<CardContent class="space-y-4">
			<AssetUploadPrompt
				title="Перетащите стикеры сюда или выберите в R2"
				hint="webp, png, jpg, .tgs или .webm"
				{busy}
				{onpick}
			/>
			{#if pack.stickers.length === 0}
				<p class="text-xs text-muted-foreground">В наборе пока нет стикеров.</p>
			{:else}
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
					{#each pack.stickers as sticker (sticker.id)}
						<StickerCard
							{sticker}
							packTitle={pack.title}
							coverStickerId={pack.coverStickerId}
							{busy}
							{onsetcover}
							ontoggle={ontoggleitem}
							ondelete={ondeleteitem}
						/>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>
</AssetDragRegion>
