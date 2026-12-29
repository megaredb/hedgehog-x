<script lang="ts">
	import { Card, CardContent, CardHeader } from '$lib/shared/ui/card';
	import { gifPackCover, type BroadcastGifPack } from '$lib/entities/broadcast';
	import AssetDragRegion from './AssetDragRegion.svelte';
	import AssetPackHeader from './AssetPackHeader.svelte';
	import AssetPackRenameForm from './AssetPackRenameForm.svelte';
	import AssetUploadPrompt from './AssetUploadPrompt.svelte';
	import GifCard from './GifCard.svelte';
	import { gifPackSummary } from './asset-models';

	interface Props {
		pack: BroadcastGifPack;
		busy: boolean;
		/** Bound to the page so an unsaved rename survives tab switches. */
		title?: string;
		onrename: (event: SubmitEvent) => void;
		ontoggle: () => void;
		ondelete: () => void;
		onpick: () => void;
		onfiles: (files: File[]) => void;
		onsetcover: (gifId: string) => void;
		ontoggleitem: (gifId: string, active: boolean) => void;
		ondeleteitem: (gifId: string, title: string) => void;
	}

	let {
		pack,
		busy,
		title = $bindable(''),
		onrename,
		ontoggle,
		ondelete,
		onpick,
		onfiles,
		onsetcover,
		ontoggleitem,
		ondeleteitem
	}: Props = $props();

	const cover = $derived(gifPackCover(pack));
	const coverData = $derived(cover ? { url: cover.mediaUrl } : null);
	const subtitle = $derived(gifPackSummary(pack));
</script>

<AssetDragRegion
	label="Область добавления GIF"
	dropText="Отпустите файлы, чтобы добавить GIF"
	{onfiles}
>
	<Card>
		<CardHeader class="gap-3">
			<AssetPackHeader kind="gif" title={pack.title} {subtitle} cover={coverData} />
			<AssetPackRenameForm
				action="renameGifPack"
				packId={pack.id}
				inputId="gif-pack-title"
				bind:title
				{busy}
				toggleLabel={pack.isActive ? 'Скрыть набор' : 'Показать набор'}
				{onrename}
				{ontoggle}
				{ondelete}
			/>
		</CardHeader>
		<CardContent class="space-y-4">
			<AssetUploadPrompt
				title="Перетащите GIF сюда или выберите в R2"
				hint="mp4 или webm"
				{busy}
				{onpick}
			/>
			{#if pack.gifs.length === 0}
				<p class="text-xs text-muted-foreground">В наборе пока нет GIF.</p>
			{:else}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{#each pack.gifs as gif (gif.id)}
						<GifCard
							{gif}
							coverGifId={pack.coverGifId}
							{busy}
							{onsetcover}
							ontoggle={ontoggleitem}
							ondelete={(gifId) => ondeleteitem(gifId, gif.title)}
						/>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>
</AssetDragRegion>
