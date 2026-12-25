<script lang="ts">
	import { adminTitle, adminStrings } from '$lib/shared/constants';
	import { invalidateAll } from '$app/navigation';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import TelegramStickerImportDialog from '$lib/features/admin/ui/broadcasts/TelegramStickerImportDialog.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import type { BroadcastGifPack, BroadcastStickerPack } from '$lib/entities/broadcast';
	import type { AdminBroadcastAssetsPageData } from '$lib/server/admin-broadcast-assets-page';
	import { Clapperboard, Smile, Sticker } from '@lucide/svelte';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';
	import { Button } from '$lib/shared/ui/button';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import {
		ASSET_DELETE_ACTIONS,
		AssetDeleteConfirm,
		AssetPackSidebar,
		AssetsStatusMessages,
		GifPackPanel,
		ReactionEmojisCard,
		StickerPackPanel,
		buildBroadcastAssetBody,
		filterGifUploadFiles,
		filterStickerUploadFiles,
		GIF_UPLOAD_ERROR,
		gifPackRows,
		gifTitleFromFileName,
		hasImportingStickerPack,
		postBroadcastAssetForm,
		STICKER_UPLOAD_ERROR,
		stickerPackRows,
		type AssetDeleteTarget,
		type AssetSection,
		type BroadcastAssetMutation,
		type BroadcastAssetPayload
	} from './broadcast-asset-parts';

	let { data }: { data: AdminBroadcastAssetsPageData } = $props();
	let activeSection = $state<AssetSection>('stickers');
	let busy = $state(false);
	let errorMessage = $state('');
	let okMessage = $state('');
	let deleteTarget = $state<AssetDeleteTarget | null>(null);
	let selectedStickerPackId = $state<string | null>(null);
	let selectedGifPackId = $state<string | null>(null);
	let stickerPickerOpen = $state(false);
	let gifPickerOpen = $state(false);
	let telegramImportOpen = $state(false);
	let telegramImportUrl = $state('');
	let emojiInput = $state('');
	let stickerTitle = $state('');
	let gifTitle = $state('');

	const activeStickerPack = $derived(
		data.assets.stickerPacks.find((pack) => pack.id === selectedStickerPackId) ??
			data.assets.stickerPacks[0] ??
			null
	);
	const activeGifPack = $derived(
		data.assets.gifPacks.find((pack) => pack.id === selectedGifPackId) ??
			data.assets.gifPacks[0] ??
			null
	);

	const sectionTabItems = $derived<TabItem<AssetSection>[]>([
		{
			value: 'reactions',
			label: 'Реакции',
			icon: Smile,
			count: data.assets.reactionEmojis.length
		},
		{
			value: 'stickers',
			label: 'Стикеры',
			icon: Sticker,
			count: data.assets.stickerPacks.length
		},
		{ value: 'gifs', label: 'GIF', icon: Clapperboard, count: data.assets.gifPacks.length }
	]);
	const stickerRows = $derived(stickerPackRows(data.assets.stickerPacks));
	const gifRows = $derived(gifPackRows(data.assets.gifPacks));

	$effect(() => {
		if (activeStickerPack) stickerTitle = activeStickerPack.title;
	});
	$effect(() => {
		if (activeGifPack) gifTitle = activeGifPack.title;
	});

	$effect(() => {
		if (!hasImportingStickerPack(data.assets.stickerPacks)) return;
		const timer = setInterval(() => {
			void invalidateAll();
		}, 1000);
		return () => clearInterval(timer);
	});

	/** One request cycle: FormData -> fetch -> inline status message -> invalidateAll. */
	async function runAssetRequest(
		body: FormData,
		fallbackError: string,
		successMessage: string | ((payload: BroadcastAssetPayload | null) => string) = 'Сохранено'
	): Promise<boolean> {
		busy = true;
		errorMessage = '';
		okMessage = '';
		try {
			const { ok, payload } = await postBroadcastAssetForm(body);
			if (!ok) {
				errorMessage = payload?.message ?? fallbackError;
				return false;
			}
			await invalidateAll();
			okMessage = typeof successMessage === 'function' ? successMessage(payload) : successMessage;
			return true;
		} catch {
			errorMessage = fallbackError;
			return false;
		} finally {
			busy = false;
		}
	}

	function runAssetMutation(
		mutation: BroadcastAssetMutation,
		fallbackError = 'Не удалось сохранить'
	): Promise<boolean> {
		return runAssetRequest(buildBroadcastAssetBody(mutation), fallbackError);
	}

	/** Sequential batch for multi-file upload/attach flows. */
	async function runAssetBatch(
		mutations: BroadcastAssetMutation[],
		options: { fallbackError: string; successMessage: (added: number) => string }
	): Promise<void> {
		busy = true;
		okMessage = '';
		let added = 0;
		try {
			for (const mutation of mutations) {
				const { ok, payload } = await postBroadcastAssetForm(buildBroadcastAssetBody(mutation));
				if (!ok) {
					errorMessage = payload?.message ?? options.fallbackError;
					break;
				}
				added += 1;
			}
			if (added > 0) {
				await invalidateAll();
				okMessage = options.successMessage(added);
			}
		} catch {
			errorMessage = options.fallbackError;
		} finally {
			busy = false;
		}
	}

	async function handleForm(event: SubmitEvent, reset = true) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const ok = await runAssetRequest(new FormData(form), 'Не удалось сохранить');
		if (ok && reset) form.reset();
	}

	function openTelegramImport(url = '') {
		telegramImportUrl = url;
		telegramImportOpen = true;
	}

	async function handleTelegramImportStarted(packId: string, title: string) {
		selectedStickerPackId = packId;
		errorMessage = '';
		okMessage = `Импорт набора «${title}» запущен`;
		await invalidateAll();
	}

	async function resumeTelegramImport(packId: string) {
		await runAssetRequest(
			buildBroadcastAssetBody({ action: 'resumeTelegramStickerPack', fields: { id: packId } }),
			'Не удалось продолжить импорт',
			(payload) => (payload?.queued === false ? 'Импорт уже выполняется' : 'Импорт продолжается')
		);
	}

	async function uploadStickerFiles(files: File[]) {
		const pack = activeStickerPack;
		if (!pack || files.length === 0) return;
		const allowed = filterStickerUploadFiles(files);
		if (allowed.length !== files.length) {
			errorMessage = STICKER_UPLOAD_ERROR;
		}
		if (allowed.length === 0) return;
		await runAssetBatch(
			allowed.map((file) => ({ action: 'uploadSticker', fields: { packId: pack.id }, file })),
			{
				fallbackError: 'Не удалось загрузить стикер',
				successMessage: (added) => 'Добавлено стикеров: ' + added
			}
		);
	}

	async function uploadGifFiles(files: File[]) {
		const pack = activeGifPack;
		if (!pack || files.length === 0) return;
		const allowed = filterGifUploadFiles(files);
		if (allowed.length !== files.length) {
			errorMessage = GIF_UPLOAD_ERROR;
		}
		if (allowed.length === 0) return;
		await runAssetBatch(
			allowed.map((file) => ({
				action: 'createGif',
				fields: { packId: pack.id, title: gifTitleFromFileName(file.name) },
				file
			})),
			{
				fallbackError: 'Не удалось загрузить GIF',
				successMessage: (added) => 'Добавлено GIF: ' + added
			}
		);
	}

	async function attachStickerFiles(files: MediaLibraryFile[]) {
		const pack = activeStickerPack;
		if (!pack || files.length === 0) return;
		await runAssetBatch(
			files.map((file) => ({
				action: 'attachSticker',
				fields: { packId: pack.id, url: file.url }
			})),
			{
				fallbackError: 'Не удалось добавить стикер из R2',
				successMessage: (added) => 'Добавлено стикеров: ' + added
			}
		);
	}

	async function attachGifFiles(files: MediaLibraryFile[]) {
		const pack = activeGifPack;
		if (!pack || files.length === 0) return;
		await runAssetBatch(
			files.map((file) => ({
				action: 'attachGif',
				fields: { packId: pack.id, title: gifTitleFromFileName(file.name), url: file.url }
			})),
			{
				fallbackError: 'Не удалось добавить GIF из R2',
				successMessage: (added) => 'Добавлено GIF: ' + added
			}
		);
	}

	async function addEmoji(value: string): Promise<boolean> {
		const emoji = value.trim();
		if (!emoji) return false;
		return runAssetMutation({ action: 'addEmoji', fields: { emoji } });
	}

	async function removeEmoji(emoji: string) {
		await runAssetMutation({ action: 'removeEmoji', fields: { emoji } });
	}

	async function toggleStickerPack(pack: BroadcastStickerPack) {
		await runAssetMutation({
			action: 'setPackActive',
			fields: { id: pack.id, active: String(!pack.isActive) }
		});
	}

	async function toggleGifPack(pack: BroadcastGifPack) {
		await runAssetMutation({
			action: 'setGifPackActive',
			fields: { id: pack.id, active: String(!pack.isActive) }
		});
	}

	async function toggleSticker(id: string, active: boolean) {
		await runAssetMutation({ action: 'setStickerActive', fields: { id, active: String(active) } });
	}

	async function toggleGif(id: string, active: boolean) {
		await runAssetMutation({ action: 'setGifActive', fields: { id, active: String(active) } });
	}

	async function setStickerCover(packId: string, stickerId: string) {
		await runAssetMutation({
			action: 'setStickerPackCover',
			fields: { id: packId, stickerId }
		});
	}

	async function setGifCover(packId: string, gifId: string) {
		await runAssetMutation({ action: 'setGifPackCover', fields: { id: packId, gifId } });
	}

	function askDelete(kind: AssetDeleteTarget['kind'], id: string, title: string) {
		deleteTarget = { kind, id, title };
	}

	async function confirmDelete() {
		if (!deleteTarget) return;
		const ok = await runAssetMutation({
			action: ASSET_DELETE_ACTIONS[deleteTarget.kind],
			fields: { id: deleteTarget.id }
		});
		if (ok) {
			if (deleteTarget.kind === 'stickerPack' && selectedStickerPackId === deleteTarget.id) {
				selectedStickerPackId = null;
			}
			if (deleteTarget.kind === 'gifPack' && selectedGifPackId === deleteTarget.id) {
				selectedGifPackId = null;
			}
			deleteTarget = null;
		}
	}
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.broadcastsAssetsTitle)}</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader title="Реакции, стикеры и GIF">
		<Button href="/admin/broadcasts" variant="outline" size="sm">← К трансляциям</Button>
	</PageHeader>
	<Tabs
		items={sectionTabItems}
		value={activeSection}
		onValueChange={(value) => (activeSection = value as AssetSection)}
		ariaLabel="Разделы ассетов"
	/>
	<AssetsStatusMessages error={errorMessage} ok={okMessage} />
	<AssetDeleteConfirm
		target={deleteTarget}
		{busy}
		onconfirm={() => void confirmDelete()}
		oncancel={() => (deleteTarget = null)}
	/>

	{#if activeSection === 'reactions'}
		<ReactionEmojisCard
			bind:value={emojiInput}
			emojis={data.assets.reactionEmojis}
			{busy}
			onadd={addEmoji}
			onremove={(emoji) => void removeEmoji(emoji)}
		/>
	{:else if activeSection === 'stickers'}
		<div class="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
			<AssetPackSidebar
				kind="sticker"
				heading="Наборы стикеров"
				packs={stickerRows}
				activePackId={activeStickerPack?.id ?? null}
				{busy}
				emptyText="Наборов пока нет."
				createAction="createPack"
				createInputId="new-sticker-pack"
				createLabel="Новый набор стикеров"
				createPlaceholder="Название"
				createInputAriaLabel="Название нового набора стикеров"
				createButtonAriaLabel="Создать набор стикеров"
				onselect={(id) => (selectedStickerPackId = id)}
				onsubmit={handleForm}
				telegramImportLabel="Импортировать из Telegram"
				ontelegramimport={() => openTelegramImport()}
			/>
			{#if activeStickerPack}
				{@const pack = activeStickerPack}
				<StickerPackPanel
					pack={activeStickerPack}
					bind:title={stickerTitle}
					{busy}
					onrename={(event) => handleForm(event, false)}
					ontoggle={() => void toggleStickerPack(pack)}
					ondelete={() => askDelete('stickerPack', pack.id, pack.title)}
					onresumeimport={() => void resumeTelegramImport(pack.id)}
					ontelegramimport={(url) => openTelegramImport(url)}
					onpick={() => (stickerPickerOpen = true)}
					onfiles={(files) => void uploadStickerFiles(files)}
					onsetcover={(stickerId) => void setStickerCover(pack.id, stickerId)}
					ontoggleitem={(id, active) => void toggleSticker(id, active)}
					ondeleteitem={(id) => askDelete('sticker', id, pack.title)}
				/>
			{:else}
				<Empty class="p-8">
					<EmptyDescription>Создайте первый набор стикеров слева.</EmptyDescription>
				</Empty>
			{/if}
		</div>
	{:else}
		<div class="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
			<AssetPackSidebar
				kind="gif"
				heading="GIF-наборы"
				packs={gifRows}
				activePackId={activeGifPack?.id ?? null}
				{busy}
				emptyText="GIF-наборов пока нет."
				createAction="createGifPack"
				createInputId="new-gif-pack"
				createLabel="Новый GIF-набор"
				createPlaceholder="Название"
				createInputAriaLabel="Название нового набора GIF"
				createButtonAriaLabel="Создать набор GIF"
				onselect={(id) => (selectedGifPackId = id)}
				onsubmit={handleForm}
			/>
			{#if activeGifPack}
				{@const pack = activeGifPack}
				<GifPackPanel
					pack={activeGifPack}
					bind:title={gifTitle}
					{busy}
					onrename={(event) => handleForm(event, false)}
					ontoggle={() => void toggleGifPack(pack)}
					ondelete={() => askDelete('gifPack', pack.id, pack.title)}
					onpick={() => (gifPickerOpen = true)}
					onfiles={(files) => void uploadGifFiles(files)}
					onsetcover={(gifId) => void setGifCover(pack.id, gifId)}
					ontoggleitem={(id, active) => void toggleGif(id, active)}
					ondeleteitem={(id, title) => askDelete('gif', id, title)}
				/>
			{:else}
				<Empty class="p-8">
					<EmptyDescription>Создайте первый GIF-набор слева.</EmptyDescription>
				</Empty>
			{/if}
		</div>
	{/if}
	<R2FilePicker
		bind:open={stickerPickerOpen}
		type="all"
		multiple
		defaultFolder="broadcasts"
		title="Стикеры из R2"
		onSelect={(file) => void attachStickerFiles([file])}
		onSelectMany={(files) => void attachStickerFiles(files)}
	/>
	<R2FilePicker
		bind:open={gifPickerOpen}
		type="all"
		multiple
		defaultFolder="broadcasts"
		title="GIF из R2"
		onSelect={(file) => void attachGifFiles([file])}
		onSelectMany={(files) => void attachGifFiles(files)}
	/>
	<TelegramStickerImportDialog
		bind:open={telegramImportOpen}
		initialUrl={telegramImportUrl}
		onStarted={handleTelegramImportStarted}
	/>
</div>
