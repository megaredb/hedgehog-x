<script lang="ts">
	import { adminTitle } from '$lib/constants/brand';
	import adminStrings from '$lib/constants/strings-admin';
	import { invalidateAll } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/components/ui/card';
	import BroadcastStickerMedia from '$lib/components/broadcasts/BroadcastStickerMedia.svelte';
	import R2FilePicker from '$lib/components/admin/content/R2FilePicker.svelte';
	import TelegramStickerImportDialog from '$lib/components/admin/broadcasts/TelegramStickerImportDialog.svelte';
	import type { MediaLibraryFile } from '$lib/server/storage/r2';
	import type { BroadcastGifPack, BroadcastStickerPack } from '$lib/broadcasts/chat-assets';
	import { Clapperboard, Plus, Star, Sticker, Trash2, UploadCloud } from '@lucide/svelte';
	import type { PageData } from './$types';

	type Section = 'reactions' | 'stickers' | 'gifs';
	type DeleteKind = 'stickerPack' | 'sticker' | 'gifPack' | 'gif';

	interface DeleteTarget {
		kind: DeleteKind;
		id: string;
		title: string;
	}

	const DELETE_ACTIONS: Record<DeleteKind, string> = {
		stickerPack: 'deleteStickerPack',
		sticker: 'deleteSticker',
		gifPack: 'deleteGifPack',
		gif: 'deleteGif'
	};

	let { data }: { data: PageData } = $props();
	let activeSection = $state<Section>('stickers');
	let busy = $state(false);
	let errorMessage = $state('');
	let okMessage = $state('');
	let emojiInput = $state('');
	let deleteTarget = $state<DeleteTarget | null>(null);
	let selectedStickerPackId = $state<string | null>(null);
	let selectedGifPackId = $state<string | null>(null);
	let stickerTitle = $state('');
	let gifTitle = $state('');
	let stickerPickerOpen = $state(false);
	let gifPickerOpen = $state(false);
	let telegramImportOpen = $state(false);
	let telegramImportUrl = $state('');
	let fileDragActive = $state(false);
	let fileDragDepth = 0;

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

	$effect(() => {
		if (activeStickerPack) stickerTitle = activeStickerPack.title;
	});
	$effect(() => {
		if (activeGifPack) gifTitle = activeGifPack.title;
	});
	$effect(() => {
		if (!data.assets.stickerPacks.some((pack) => pack.importState === 'importing')) return;
		const timer = setInterval(() => {
			void invalidateAll();
		}, 1000);
		return () => clearInterval(timer);
	});

	function stickerCover(pack: BroadcastStickerPack) {
		return (
			pack.stickers.find((sticker) => sticker.id === pack.coverStickerId) ??
			pack.stickers.find((sticker) => sticker.isActive) ??
			pack.stickers[0] ??
			null
		);
	}

	function gifCover(pack: BroadcastGifPack) {
		return (
			pack.gifs.find((gif) => gif.id === pack.coverGifId) ??
			pack.gifs.find((gif) => gif.isActive) ??
			pack.gifs[0] ??
			null
		);
	}

	async function postData(body: FormData): Promise<boolean> {
		busy = true;
		errorMessage = '';
		okMessage = '';
		try {
			const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				errorMessage = payload?.message ?? 'Не удалось сохранить';
				return false;
			}
			await invalidateAll();
			okMessage = 'Сохранено';
			return true;
		} catch {
			errorMessage = 'Не удалось сохранить';
			return false;
		} finally {
			busy = false;
		}
	}

	async function handleForm(event: SubmitEvent, reset = true) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const ok = await postData(new FormData(form));
		if (ok && reset) form.reset();
	}

	function openTelegramImport(url = '') {
		telegramImportUrl = url;
		telegramImportOpen = true;
	}

	function telegramPackUrl(pack: BroadcastStickerPack): string {
		return pack.telegramSetName ? `https://t.me/addstickers/${pack.telegramSetName}` : '';
	}

	async function handleTelegramImportStarted(packId: string, title: string) {
		selectedStickerPackId = packId;
		errorMessage = '';
		okMessage = `Импорт набора «${title}» запущен`;
		await invalidateAll();
	}

	async function resumeTelegramImport(packId: string) {
		busy = true;
		errorMessage = '';
		okMessage = '';
		try {
			const body = new FormData();
			body.set('action', 'resumeTelegramStickerPack');
			body.set('id', packId);
			const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				errorMessage = payload?.message ?? 'Не удалось продолжить импорт';
				return;
			}
			okMessage = payload?.queued === false ? 'Импорт уже выполняется' : 'Импорт продолжается';
			await invalidateAll();
		} catch {
			errorMessage = 'Не удалось продолжить импорт';
		} finally {
			busy = false;
		}
	}

	function isFileDragEvent(event: DragEvent): boolean {
		const dataTransfer = event.dataTransfer;
		if (!dataTransfer) return false;
		const types = Array.from(dataTransfer.types);
		return (
			types.includes('Files') ||
			types.includes('application/x-moz-file') ||
			dataTransfer.files.length > 0
		);
	}

	function resetFileDrag() {
		fileDragDepth = 0;
		fileDragActive = false;
	}

	function handleFileDragEnter(event: DragEvent) {
		if (!isFileDragEvent(event) || activeSection === 'reactions') return;
		if (activeSection === 'stickers' && !activeStickerPack) return;
		if (activeSection === 'gifs' && !activeGifPack) return;
		event.preventDefault();
		fileDragDepth += 1;
		fileDragActive = true;
	}

	function handleFileDragOver(event: DragEvent) {
		if (!isFileDragEvent(event) || activeSection === 'reactions') return;
		if (activeSection === 'stickers' && !activeStickerPack) return;
		if (activeSection === 'gifs' && !activeGifPack) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		fileDragActive = true;
	}

	function handleFileDragLeave() {
		if (!fileDragActive) return;
		fileDragDepth = Math.max(0, fileDragDepth - 1);
		if (fileDragDepth === 0) fileDragActive = false;
	}

	function handleFileDrop(event: DragEvent) {
		if (!isFileDragEvent(event)) return;
		event.preventDefault();
		const files = Array.from(event.dataTransfer?.files ?? []);
		resetFileDrag();
		if (activeSection === 'stickers' && activeStickerPack) {
			void uploadStickerFiles(files);
		} else if (activeSection === 'gifs' && activeGifPack) {
			void uploadGifFiles(files);
		}
	}

	async function uploadStickerFiles(files: File[]) {
		const pack = activeStickerPack;
		if (!pack || files.length === 0) return;
		const allowed = files.filter(
			(file) => /\.(webp|png|jpe?g|tgs|webm)$/i.test(file.name) || file.type.startsWith('image/')
		);
		if (allowed.length !== files.length) {
			errorMessage = 'Для стикеров подходят webp/png/jpg, .tgs и .webm';
		}
		if (allowed.length === 0) return;
		busy = true;
		okMessage = '';
		let added = 0;
		try {
			for (const file of allowed) {
				const body = new FormData();
				body.set('action', 'uploadSticker');
				body.set('packId', pack.id);
				body.set('file', file);
				const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
				const payload = await res.json().catch(() => null);
				if (!res.ok) {
					errorMessage = payload?.message ?? 'Не удалось загрузить стикер';
					break;
				}
				added += 1;
			}
			if (added > 0) {
				await invalidateAll();
				okMessage = 'Добавлено стикеров: ' + added;
			}
		} catch {
			errorMessage = 'Не удалось загрузить стикер';
		} finally {
			busy = false;
		}
	}

	async function uploadGifFiles(files: File[]) {
		const pack = activeGifPack;
		if (!pack || files.length === 0) return;
		const allowed = files.filter((file) => /\.(mp4|webm|mov|m4v)$/i.test(file.name));
		if (allowed.length !== files.length) {
			errorMessage = 'Для GIF подходят mp4/webm';
		}
		if (allowed.length === 0) return;
		busy = true;
		okMessage = '';
		let added = 0;
		try {
			for (const file of allowed) {
				const body = new FormData();
				body.set('action', 'createGif');
				body.set('packId', pack.id);
				body.set('title', file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'GIF');
				body.set('file', file);
				const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
				const payload = await res.json().catch(() => null);
				if (!res.ok) {
					errorMessage = payload?.message ?? 'Не удалось загрузить GIF';
					break;
				}
				added += 1;
			}
			if (added > 0) {
				await invalidateAll();
				okMessage = 'Добавлено GIF: ' + added;
			}
		} catch {
			errorMessage = 'Не удалось загрузить GIF';
		} finally {
			busy = false;
		}
	}

	async function attachStickerFiles(files: MediaLibraryFile[]) {
		const pack = activeStickerPack;
		if (!pack || files.length === 0) return;
		busy = true;
		okMessage = '';
		let added = 0;
		try {
			for (const file of files) {
				const body = new FormData();
				body.set('action', 'attachSticker');
				body.set('packId', pack.id);
				body.set('url', file.url);
				const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
				const payload = await res.json().catch(() => null);
				if (!res.ok) {
					errorMessage = payload?.message ?? 'Не удалось добавить стикер из R2';
					break;
				}
				added += 1;
			}
			if (added > 0) {
				await invalidateAll();
				okMessage = 'Добавлено стикеров: ' + added;
			}
		} catch {
			errorMessage = 'Не удалось добавить стикер из R2';
		} finally {
			busy = false;
		}
	}

	async function attachGifFiles(files: MediaLibraryFile[]) {
		const pack = activeGifPack;
		if (!pack || files.length === 0) return;
		busy = true;
		okMessage = '';
		let added = 0;
		try {
			for (const file of files) {
				const body = new FormData();
				body.set('action', 'attachGif');
				body.set('packId', pack.id);
				body.set('title', file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'GIF');
				body.set('url', file.url);
				const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
				const payload = await res.json().catch(() => null);
				if (!res.ok) {
					errorMessage = payload?.message ?? 'Не удалось добавить GIF из R2';
					break;
				}
				added += 1;
			}
			if (added > 0) {
				await invalidateAll();
				okMessage = 'Добавлено GIF: ' + added;
			}
		} catch {
			errorMessage = 'Не удалось добавить GIF из R2';
		} finally {
			busy = false;
		}
	}

	async function addEmoji() {
		const emoji = emojiInput.trim();
		if (!emoji) return;
		const body = new FormData();
		body.set('action', 'addEmoji');
		body.set('emoji', emoji);
		if (await postData(body)) emojiInput = '';
	}

	async function removeEmoji(emoji: string) {
		const body = new FormData();
		body.set('action', 'removeEmoji');
		body.set('emoji', emoji);
		await postData(body);
	}

	async function toggleStickerPack(pack: BroadcastStickerPack) {
		const body = new FormData();
		body.set('action', 'setPackActive');
		body.set('id', pack.id);
		body.set('active', String(!pack.isActive));
		await postData(body);
	}

	async function toggleGifPack(pack: BroadcastGifPack) {
		const body = new FormData();
		body.set('action', 'setGifPackActive');
		body.set('id', pack.id);
		body.set('active', String(!pack.isActive));
		await postData(body);
	}

	async function toggleSticker(id: string, active: boolean) {
		const body = new FormData();
		body.set('action', 'setStickerActive');
		body.set('id', id);
		body.set('active', String(active));
		await postData(body);
	}

	async function toggleGif(id: string, active: boolean) {
		const body = new FormData();
		body.set('action', 'setGifActive');
		body.set('id', id);
		body.set('active', String(active));
		await postData(body);
	}

	async function setStickerCover(packId: string, stickerId: string) {
		const body = new FormData();
		body.set('action', 'setStickerPackCover');
		body.set('id', packId);
		body.set('stickerId', stickerId);
		await postData(body);
	}

	async function setGifCover(packId: string, gifId: string) {
		const body = new FormData();
		body.set('action', 'setGifPackCover');
		body.set('id', packId);
		body.set('gifId', gifId);
		await postData(body);
	}

	function askDelete(kind: DeleteKind, id: string, title: string) {
		deleteTarget = { kind, id, title };
	}

	async function confirmDelete() {
		if (!deleteTarget) return;
		const body = new FormData();
		body.set('action', DELETE_ACTIONS[deleteTarget.kind]);
		body.set('id', deleteTarget.id);
		const ok = await postData(body);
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

	const deleteDescription = $derived.by(() => {
		if (!deleteTarget) return '';
		if (deleteTarget.kind === 'stickerPack') {
			return `Набор «${deleteTarget.title}» и все его стикеры будут удалены.`;
		}
		if (deleteTarget.kind === 'gifPack') {
			return `Набор «${deleteTarget.title}» и все его GIF будут удалены.`;
		}
		return `Будет удалён элемент «${deleteTarget.title}».`;
	});
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.broadcastsAssetsTitle)}</title>
</svelte:head>

<div class="space-y-5">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">Реакции, стикеры и GIF</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				Реакции и медиа для чата трансляций. Файлы загружаются в R2, всё это можно скрыть или
				удалить без перезапуска.
			</p>
		</div>
		<Button href="/admin/broadcasts" variant="outline" size="sm">← К трансляциям</Button>
	</div>

	<div class="flex flex-wrap gap-1 rounded-xl border border-border/50 bg-muted/30 p-1">
		<button
			type="button"
			class="rounded-lg px-3 py-1.5 text-sm transition {activeSection === 'reactions'
				? 'bg-card font-semibold shadow-sm'
				: 'text-muted-foreground hover:bg-card/70'}"
			onclick={() => (activeSection = 'reactions')}
			aria-pressed={activeSection === 'reactions'}
			>Реакции · {data.assets.reactionEmojis.length}</button
		>
		<button
			type="button"
			class="rounded-lg px-3 py-1.5 text-sm transition {activeSection === 'stickers'
				? 'bg-card font-semibold shadow-sm'
				: 'text-muted-foreground hover:bg-card/70'}"
			onclick={() => (activeSection = 'stickers')}
			aria-pressed={activeSection === 'stickers'}
			>Стикеры · {data.assets.stickerPacks.length} наборов</button
		>
		<button
			type="button"
			class="rounded-lg px-3 py-1.5 text-sm transition {activeSection === 'gifs'
				? 'bg-card font-semibold shadow-sm'
				: 'text-muted-foreground hover:bg-card/70'}"
			onclick={() => (activeSection = 'gifs')}
			aria-pressed={activeSection === 'gifs'}>GIF · {data.assets.gifPacks.length} наборов</button
		>
	</div>

	{#if errorMessage}<p class="text-sm text-destructive" role="alert">{errorMessage}</p>{/if}
	{#if okMessage}<p class="text-sm text-emerald-600" role="status">{okMessage}</p>{/if}

	{#if deleteTarget}
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3"
			role="alertdialog"
			aria-label="Подтверждение удаления"
		>
			<div>
				<p class="text-sm font-semibold">Удалить без возможности восстановления?</p>
				<p class="text-xs text-muted-foreground">{deleteDescription}</p>
			</div>
			<div class="flex gap-2">
				<Button
					variant="destructive"
					size="sm"
					onclick={() => void confirmDelete()}
					disabled={busy}
				>
					Удалить
				</Button>
				<Button variant="outline" size="sm" onclick={() => (deleteTarget = null)} disabled={busy}>
					Отмена
				</Button>
			</div>
		</div>
	{/if}

	{#if activeSection === 'reactions'}
		<Card>
			<CardHeader><CardTitle>Эмодзи для реакций</CardTitle></CardHeader>
			<CardContent class="space-y-4">
				<p class="text-xs text-muted-foreground">
					Первые семь идут в быстрый ряд под сообщением, остальные — в раскрытом пикере.
				</p>
				<div class="flex flex-wrap gap-1.5">
					{#each data.assets.reactionEmojis as emoji (emoji)}
						<span
							class="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 py-0.5 pr-1 pl-2 text-base"
						>
							{emoji}
							<button
								type="button"
								class="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
								onclick={() => void removeEmoji(emoji)}
								disabled={busy}
								aria-label="Удалить эмодзи {emoji}"><Trash2 class="h-3 w-3" /></button
							>
						</span>
					{/each}
				</div>
				<div class="flex max-w-sm gap-2">
					<Input
						bind:value={emojiInput}
						placeholder="Например, 🔥"
						aria-label="Новый эмодзи реакции"
						maxlength={16}
					/>
					<Button
						type="button"
						size="sm"
						onclick={() => void addEmoji()}
						disabled={busy || !emojiInput.trim()}
					>
						<Plus class="h-3.5 w-3.5" /> Добавить
					</Button>
				</div>
			</CardContent>
		</Card>
	{:else if activeSection === 'stickers'}
		<div class="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
			<Card class="lg:sticky lg:top-4">
				<CardHeader>
					<CardTitle class="flex items-center gap-2 text-base"
						><Sticker class="h-4 w-4" /> Наборы стикеров</CardTitle
					>
				</CardHeader>
				<CardContent class="space-y-3">
					<div class="space-y-1">
						{#each data.assets.stickerPacks as pack (pack.id)}
							{@const cover = stickerCover(pack)}
							<button
								type="button"
								class="flex w-full items-center gap-2 rounded-lg border p-2 text-left transition {activeStickerPack?.id ===
								pack.id
									? 'border-primary bg-primary/10'
									: 'border-transparent hover:bg-muted/60'}"
								onclick={() => (selectedStickerPackId = pack.id)}
								aria-pressed={activeStickerPack?.id === pack.id}
							>
								<span
									class="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted"
								>
									{#if cover}
										<BroadcastStickerMedia
											mediaUrl={cover.mediaUrl}
											mediaType={cover.mediaType}
											alt=""
											class="h-9 w-9 object-contain"
										/>
									{:else}<Sticker class="h-4 w-4 text-muted-foreground" />{/if}
								</span>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-xs font-medium">{pack.title}</span>
									<span class="block text-[10px] text-muted-foreground">
										{pack.stickers.length} шт. · {pack.isActive ? 'доступен' : 'скрыт'}
									</span>
									{#if pack.source === 'telegram'}
										<span class="block truncate text-[10px] text-muted-foreground">
											Telegram{#if pack.importState === 'importing'}
												· {pack.importDone}/{pack.importTotal}{:else if pack.importState === 'failed'}
												· ошибка{/if}
										</span>
									{/if}
								</span>
							</button>
						{:else}
							<p class="py-3 text-xs text-muted-foreground">Наборов пока нет.</p>
						{/each}
					</div>
					<form class="border-t border-border/50 pt-3" onsubmit={handleForm}>
						<input type="hidden" name="action" value="createPack" />
						<Label for="new-sticker-pack" class="text-[11px]">Новый набор стикеров</Label>
						<div class="mt-1 flex gap-1.5">
							<Input
								id="new-sticker-pack"
								name="title"
								placeholder="Название"
								required
								maxlength={120}
								aria-label="Название нового набора стикеров"
							/>
							<Button type="submit" size="sm" disabled={busy} aria-label="Создать набор стикеров">
								<Plus class="h-3.5 w-3.5" />
							</Button>
						</div>
					</form>
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="w-full"
						disabled={busy}
						onclick={() => openTelegramImport()}
					>
						Импортировать из Telegram
					</Button>
				</CardContent>
			</Card>

			{#if activeStickerPack}
				{@const pack = activeStickerPack}
				{@const cover = stickerCover(pack)}
				<div
					class="relative"
					role="region"
					aria-label="Область добавления стикеров"
					ondragenter={handleFileDragEnter}
					ondragover={handleFileDragOver}
					ondragleave={handleFileDragLeave}
					ondrop={handleFileDrop}
				>
					<Card>
						<CardHeader class="gap-3">
							<div class="flex flex-wrap items-center gap-3">
								<div
									class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-muted"
								>
									{#if cover}
										<BroadcastStickerMedia
											mediaUrl={cover.mediaUrl}
											mediaType={cover.mediaType}
											alt={pack.title}
											class="h-14 w-14 object-contain"
										/>
									{:else}<Sticker class="h-6 w-6 text-muted-foreground" />{/if}
								</div>
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-2">
										<CardTitle class="text-base">{pack.title}</CardTitle>
										{#if pack.source === 'telegram'}
											<span
												class="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
												>Telegram</span
											>
										{/if}
									</div>
									<p class="text-xs text-muted-foreground">
										{pack.stickers.length} стикеров · {pack.isActive
											? 'доступен пользователям'
											: 'скрыт'}
									</p>
								</div>
							</div>
							{#if pack.source === 'telegram'}
								<div class="space-y-2 rounded-lg border border-border/50 bg-muted/20 p-2.5">
									{#if pack.importState === 'importing'}
										<div class="flex flex-wrap items-center justify-between gap-2">
											<p class="text-xs" role="status">
												Импорт из Telegram: {pack.importDone} из {pack.importTotal}
											</p>
											<Button
												type="button"
												size="sm"
												variant="outline"
												onclick={() => void resumeTelegramImport(pack.id)}
												disabled={busy}>Продолжить</Button
											>
										</div>
										<div class="h-1.5 overflow-hidden rounded-full bg-muted">
											<div
												class="h-full rounded-full bg-primary transition-[width]"
												style={`width: ${Math.min(100, Math.round((pack.importDone / Math.max(1, pack.importTotal)) * 100))}%`}
											></div>
										</div>
									{:else if pack.importState === 'failed'}
										<div class="flex flex-wrap items-center justify-between gap-2">
											<p class="min-w-0 flex-1 text-xs text-destructive" role="alert">
												{pack.importError ?? 'Не удалось импортировать набор из Telegram.'}
											</p>
											<Button
												type="button"
												size="sm"
												variant="outline"
												onclick={() => void resumeTelegramImport(pack.id)}
												disabled={busy}>Повторить импорт</Button
											>
										</div>
									{:else if pack.telegramSetName}
										<div class="flex flex-wrap items-center justify-between gap-2">
											<!-- eslint-disable svelte/no-navigation-without-resolve -- external Telegram link -->
											<a
												class="text-xs text-primary hover:underline"
												href={telegramPackUrl(pack)}
												target="_blank"
												rel="noreferrer">Открыть в Telegram</a
											>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
											<Button
												type="button"
												size="sm"
												variant="outline"
												disabled={busy}
												onclick={() => openTelegramImport(telegramPackUrl(pack))}
												>Обновить из Telegram</Button
											>
										</div>
									{/if}
								</div>
							{/if}
							<form
								class="flex flex-wrap items-end gap-2"
								onsubmit={(event) => handleForm(event, false)}
							>
								<input type="hidden" name="action" value="renameStickerPack" />
								<input type="hidden" name="id" value={pack.id} />
								<div class="min-w-44 flex-1">
									<Label for="sticker-pack-title" class="text-[11px]">Название набора</Label>
									<Input
										id="sticker-pack-title"
										name="title"
										bind:value={stickerTitle}
										required
										maxlength={120}
									/>
								</div>
								<Button type="submit" size="sm" disabled={busy}>Переименовать</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									onclick={() => void toggleStickerPack(pack)}
									disabled={busy ||
										pack.importState === 'importing' ||
										(!pack.isActive && pack.importState !== 'ready')}
									>{pack.isActive ? 'Скрыть набор' : 'Показать набор'}</Button
								>
								<Button
									type="button"
									size="sm"
									variant="destructive"
									onclick={() => askDelete('stickerPack', pack.id, pack.title)}
									disabled={busy || pack.importState === 'importing'}>Удалить набор</Button
								>
							</form>
						</CardHeader>
						<CardContent class="space-y-4">
							<div
								class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border/60 p-3"
							>
								<div class="flex items-center gap-3">
									<UploadCloud class="h-5 w-5 shrink-0 text-muted-foreground" />
									<div>
										<p class="text-xs font-medium">Перетащите стикеры сюда или выберите в R2</p>
										<p class="text-[10px] text-muted-foreground">webp, png, jpg, .tgs или .webm</p>
									</div>
								</div>
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={busy}
									onclick={() => (stickerPickerOpen = true)}
								>
									<UploadCloud class="h-3.5 w-3.5" /> Выбрать или загрузить в R2
								</Button>
							</div>

							{#if pack.stickers.length === 0}
								<p class="text-xs text-muted-foreground">В наборе пока нет стикеров.</p>
							{:else}
								<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
									{#each pack.stickers as sticker (sticker.id)}
										<div
											class="flex flex-col rounded-xl border border-border/50 bg-muted/20 p-2 {sticker.isActive &&
											!sticker.sourceRemovedAt
												? ''
												: 'opacity-55'}"
										>
											<div
												class="flex h-24 items-center justify-center rounded-lg bg-background/30"
											>
												<BroadcastStickerMedia
													mediaUrl={sticker.mediaUrl}
													mediaType={sticker.mediaType}
													alt={pack.title}
													class="h-24 w-24 object-contain"
												/>
											</div>
											<div
												class="mt-1.5 flex items-center justify-between gap-1 text-[10px] text-muted-foreground"
											>
												<span>{sticker.mediaType}</span>
												<span>{sticker.emoji ?? ''}</span>
											</div>
											{#if sticker.sourceRemovedAt}
												<p class="mt-1 text-[10px] text-destructive">
													Стикера больше нет в Telegram
												</p>
											{/if}
											<div class="mt-1.5 grid grid-cols-2 gap-1">
												<button
													type="button"
													class="col-span-2 flex h-6 items-center justify-center gap-1 rounded-md border px-1 text-[10px] transition {pack.coverStickerId ===
													sticker.id
														? 'border-primary bg-primary/15 text-primary'
														: 'border-border/60 hover:bg-muted'}"
													onclick={() => void setStickerCover(pack.id, sticker.id)}
													disabled={busy ||
														pack.coverStickerId === sticker.id ||
														Boolean(sticker.sourceRemovedAt)}
													aria-label={pack.coverStickerId === sticker.id
														? 'Иконка набора'
														: 'Сделать иконкой набора'}
												>
													<Star class="h-3 w-3" />
													{pack.coverStickerId === sticker.id ? 'Иконка' : 'Иконкой'}
												</button>
												<button
													type="button"
													class="h-6 rounded-md border border-border/60 px-1 text-[10px] hover:bg-muted disabled:opacity-40"
													onclick={() => void toggleSticker(sticker.id, !sticker.isActive)}
													disabled={busy || Boolean(sticker.sourceRemovedAt)}
													aria-label={sticker.sourceRemovedAt
														? 'Стикер отсутствует в Telegram'
														: sticker.isActive
															? 'Скрыть стикер'
															: 'Показать стикер'}
													>{sticker.sourceRemovedAt
														? 'Нет в TG'
														: sticker.isActive
															? 'Скрыть'
															: 'Показать'}</button
												>
												<button
													type="button"
													class="flex h-6 items-center justify-center rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-40"
													onclick={() => askDelete('sticker', sticker.id, pack.title)}
													disabled={busy}
													aria-label="Удалить стикер"><Trash2 class="h-3 w-3" /></button
												>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						</CardContent>
					</Card>
					{#if fileDragActive}
						<div
							class="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary bg-background/90 p-6 text-center backdrop-blur-sm"
						>
							<UploadCloud class="h-6 w-6 text-primary" />
							<p class="text-sm font-medium">Отпустите файлы, чтобы добавить стикеров</p>
						</div>
					{/if}
				</div>
			{:else}
				<Card
					><CardContent class="py-10 text-center text-sm text-muted-foreground"
						>Создайте первый набор стикеров слева.</CardContent
					></Card
				>
			{/if}
		</div>
	{:else}
		<div class="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
			<Card class="lg:sticky lg:top-4">
				<CardHeader>
					<CardTitle class="flex items-center gap-2 text-base"
						><Clapperboard class="h-4 w-4" /> GIF-наборы</CardTitle
					>
				</CardHeader>
				<CardContent class="space-y-3">
					<div class="space-y-1">
						{#each data.assets.gifPacks as pack (pack.id)}
							{@const cover = gifCover(pack)}
							<button
								type="button"
								class="flex w-full items-center gap-2 rounded-lg border p-2 text-left transition {activeGifPack?.id ===
								pack.id
									? 'border-primary bg-primary/10'
									: 'border-transparent hover:bg-muted/60'}"
								onclick={() => (selectedGifPackId = pack.id)}
								aria-pressed={activeGifPack?.id === pack.id}
							>
								<span
									class="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted"
								>
									{#if cover}
										<video
											src={cover.mediaUrl}
											class="h-9 w-9 object-cover"
											autoplay
											loop
											muted
											playsinline
										></video>
									{:else}<Clapperboard class="h-4 w-4 text-muted-foreground" />{/if}
								</span>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-xs font-medium">{pack.title}</span>
									<span class="block text-[10px] text-muted-foreground">
										{pack.gifs.length} шт. · {pack.isActive ? 'доступен' : 'скрыт'}
									</span>
								</span>
							</button>
						{:else}
							<p class="py-3 text-xs text-muted-foreground">GIF-наборов пока нет.</p>
						{/each}
					</div>
					<form class="border-t border-border/50 pt-3" onsubmit={handleForm}>
						<input type="hidden" name="action" value="createGifPack" />
						<Label for="new-gif-pack" class="text-[11px]">Новый GIF-набор</Label>
						<div class="mt-1 flex gap-1.5">
							<Input
								id="new-gif-pack"
								name="title"
								placeholder="Название"
								required
								maxlength={120}
								aria-label="Название нового набора GIF"
							/>
							<Button type="submit" size="sm" disabled={busy} aria-label="Создать набор GIF">
								<Plus class="h-3.5 w-3.5" />
							</Button>
						</div>
					</form>
				</CardContent>
			</Card>

			{#if activeGifPack}
				{@const pack = activeGifPack}
				{@const cover = gifCover(pack)}
				<div
					class="relative"
					role="region"
					aria-label="Область добавления GIF"
					ondragenter={handleFileDragEnter}
					ondragover={handleFileDragOver}
					ondragleave={handleFileDragLeave}
					ondrop={handleFileDrop}
				>
					<Card>
						<CardHeader class="gap-3">
							<div class="flex flex-wrap items-center gap-3">
								<div
									class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-muted"
								>
									{#if cover}
										<video
											src={cover.mediaUrl}
											class="h-14 w-14 object-cover"
											autoplay
											loop
											muted
											playsinline
										></video>
									{:else}<Clapperboard class="h-6 w-6 text-muted-foreground" />{/if}
								</div>
								<div class="min-w-0 flex-1">
									<CardTitle class="text-base">{pack.title}</CardTitle>
									<p class="text-xs text-muted-foreground">
										{pack.gifs.length} GIF · {pack.isActive ? 'доступен пользователям' : 'скрыт'}
									</p>
								</div>
							</div>
							<form
								class="flex flex-wrap items-end gap-2"
								onsubmit={(event) => handleForm(event, false)}
							>
								<input type="hidden" name="action" value="renameGifPack" />
								<input type="hidden" name="id" value={pack.id} />
								<div class="min-w-44 flex-1">
									<Label for="gif-pack-title" class="text-[11px]">Название набора</Label>
									<Input
										id="gif-pack-title"
										name="title"
										bind:value={gifTitle}
										required
										maxlength={120}
									/>
								</div>
								<Button type="submit" size="sm" disabled={busy}>Переименовать</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									onclick={() => void toggleGifPack(pack)}
									disabled={busy}>{pack.isActive ? 'Скрыть набор' : 'Показать набор'}</Button
								>
								<Button
									type="button"
									size="sm"
									variant="destructive"
									onclick={() => askDelete('gifPack', pack.id, pack.title)}
									disabled={busy}>Удалить набор</Button
								>
							</form>
						</CardHeader>
						<CardContent class="space-y-4">
							<div
								class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border/60 p-3"
							>
								<div class="flex items-center gap-3">
									<UploadCloud class="h-5 w-5 shrink-0 text-muted-foreground" />
									<div>
										<p class="text-xs font-medium">Перетащите GIF сюда или выберите в R2</p>
										<p class="text-[10px] text-muted-foreground">mp4 или webm</p>
									</div>
								</div>
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={busy}
									onclick={() => (gifPickerOpen = true)}
								>
									<UploadCloud class="h-3.5 w-3.5" /> Выбрать или загрузить в R2
								</Button>
							</div>

							{#if pack.gifs.length === 0}
								<p class="text-xs text-muted-foreground">В наборе пока нет GIF.</p>
							{:else}
								<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
									{#each pack.gifs as gif (gif.id)}
										<div
											class="rounded-xl border border-border/50 bg-muted/20 p-2 {gif.isActive
												? ''
												: 'opacity-55'}"
										>
											<video
												src={gif.mediaUrl}
												class="h-40 w-full rounded-lg object-cover"
												autoplay
												loop
												muted
												playsinline
											></video>
											<div class="mt-1.5 text-xs font-medium">{gif.title}</div>
											<div class="mt-2 grid grid-cols-2 gap-1">
												<button
													type="button"
													class="col-span-2 flex h-6 items-center justify-center gap-1 rounded-md border px-1 text-[10px] transition {pack.coverGifId ===
													gif.id
														? 'border-primary bg-primary/15 text-primary'
														: 'border-border/60 hover:bg-muted'}"
													onclick={() => void setGifCover(pack.id, gif.id)}
													disabled={busy || pack.coverGifId === gif.id}
													aria-label={pack.coverGifId === gif.id
														? 'Иконка набора'
														: 'Сделать иконкой набора'}
												>
													<Star class="h-3 w-3" />
													{pack.coverGifId === gif.id ? 'Иконка' : 'Иконкой'}
												</button>
												<button
													type="button"
													class="h-6 rounded-md border border-border/60 px-1 text-[10px] hover:bg-muted disabled:opacity-40"
													onclick={() => void toggleGif(gif.id, !gif.isActive)}
													disabled={busy}
													aria-label={gif.isActive ? 'Скрыть GIF' : 'Показать GIF'}
													>{gif.isActive ? 'Скрыть' : 'Показать'}</button
												>
												<button
													type="button"
													class="flex h-6 items-center justify-center rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-40"
													onclick={() => askDelete('gif', gif.id, gif.title)}
													disabled={busy}
													aria-label="Удалить GIF"><Trash2 class="h-3 w-3" /></button
												>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						</CardContent>
					</Card>
					{#if fileDragActive}
						<div
							class="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary bg-background/90 p-6 text-center backdrop-blur-sm"
						>
							<UploadCloud class="h-6 w-6 text-primary" />
							<p class="text-sm font-medium">Отпустите файлы, чтобы добавить GIF</p>
						</div>
					{/if}
				</div>
			{:else}
				<Card
					><CardContent class="py-10 text-center text-sm text-muted-foreground"
						>Создайте первый GIF-набор слева.</CardContent
					></Card
				>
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
