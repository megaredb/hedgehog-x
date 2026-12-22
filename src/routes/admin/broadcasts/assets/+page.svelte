<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/components/ui/card';
	import BroadcastStickerMedia from '$lib/components/broadcasts/BroadcastStickerMedia.svelte';
	import { Clapperboard, Plus, Sticker, Trash2 } from '@lucide/svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let busy = $state(false);
	let errorMessage = $state('');
	let okMessage = $state('');
	let emojiInput = $state('');

	async function postData(body: FormData) {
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

	async function handleForm(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const ok = await postData(new FormData(form));
		if (ok) form.reset();
	}

	async function addEmoji() {
		const emoji = emojiInput.trim();
		if (!emoji) return;
		const body = new FormData();
		body.set('action', 'addEmoji');
		body.set('emoji', emoji);
		if (await postData(body)) emojiInput = '';
	}

	async function togglePack(id: string, active: boolean) {
		const body = new FormData();
		body.set('action', 'setPackActive');
		body.set('id', id);
		body.set('active', String(active));
		await postData(body);
	}

	async function removeEmoji(emoji: string) {
		const body = new FormData();
		body.set('action', 'removeEmoji');
		body.set('emoji', emoji);
		await postData(body);
	}

	async function toggleGif(id: string, active: boolean) {
		const body = new FormData();
		body.set('action', 'setGifActive');
		body.set('id', id);
		body.set('active', String(active));
		await postData(body);
	}

	async function toggleGifPack(id: string, active: boolean) {
		const body = new FormData();
		body.set('action', 'setGifPackActive');
		body.set('id', id);
		body.set('active', String(active));
		await postData(body);
	}

	async function toggleSticker(id: string, active: boolean) {
		const body = new FormData();
		body.set('action', 'setStickerActive');
		body.set('id', id);
		body.set('active', String(active));
		await postData(body);
	}
</script>

<svelte:head>
	<title>Реакции, стикеры и GIF | Админ-панель</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">Реакции, стикеры и GIF</h1>
		<p class="text-sm text-muted-foreground">
			Настройте эмодзи для реакций, наборы стикеров и GIF, доступные пользователям чата трансляций.
		</p>
	</div>

	{#if errorMessage}<p class="text-sm text-destructive" role="alert">{errorMessage}</p>{/if}
	{#if okMessage}<p class="text-sm text-emerald-600" role="status">{okMessage}</p>{/if}

	<Card>
		<CardHeader><CardTitle>Эмодзи для реакций</CardTitle></CardHeader>
		<CardContent class="space-y-3">
			<p class="text-xs text-muted-foreground">
				Первые семь показываются в быстром ряду под сообщением, остальные — в раскрытом меню
				реакций.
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

	<Card>
		<CardHeader><CardTitle>Наборы стикеров</CardTitle></CardHeader>
		<CardContent class="space-y-5">
			<p class="text-xs text-muted-foreground">
				Поддерживаются статичные стикеры webp/png/jpg, анимированные .tgs (Lottie) и видео-стикеры
				.webm. В чате стикеры открываются по наборам; скрывать можно как набор, так и отдельный
				стикер.
			</p>
			{#each data.assets.stickerPacks as pack (pack.id)}
				<section class="rounded-xl border border-border/60 p-3">
					<div class="flex flex-wrap items-center gap-2">
						<Sticker class="h-4 w-4 text-muted-foreground" />
						<h3 class="text-sm font-semibold">{pack.title}</h3>
						<span class="text-[11px] text-muted-foreground">{pack.stickers.length} шт.</span>
						<span
							class="ml-auto text-[11px] {pack.isActive
								? 'text-emerald-600'
								: 'text-muted-foreground'}"
						>
							{pack.isActive ? 'Доступен пользователям' : 'Скрыт'}
						</span>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onclick={() => void togglePack(pack.id, !pack.isActive)}
							disabled={busy}
						>
							{pack.isActive ? 'Скрыть' : 'Показать'}
						</Button>
					</div>
					<div class="mt-3 flex flex-wrap items-end gap-2">
						{#each pack.stickers as sticker (sticker.id)}
							<div
								class="rounded-lg border border-border/50 bg-muted/30 p-1 {sticker.isActive
									? ''
									: 'opacity-50'}"
							>
								<BroadcastStickerMedia
									mediaUrl={sticker.mediaUrl}
									mediaType={sticker.mediaType}
									alt={pack.title}
									class="h-16 w-16 object-contain"
								/>
								<p class="text-center text-[9px] text-muted-foreground">{sticker.mediaType}</p>
								<button
									type="button"
									class="mt-1 w-full rounded-md border border-border/60 px-1 py-0.5 text-[9px] text-muted-foreground transition hover:bg-muted disabled:opacity-40"
									onclick={() => void toggleSticker(sticker.id, !sticker.isActive)}
									disabled={busy}
									aria-label={sticker.isActive ? 'Скрыть стикер' : 'Показать стикер'}
									>{sticker.isActive ? 'Скрыть' : 'Показать'}</button
								>
							</div>
						{/each}
					</div>
					<form class="mt-3 flex flex-wrap items-center gap-2" onsubmit={handleForm}>
						<input type="hidden" name="action" value="uploadSticker" />
						<input type="hidden" name="packId" value={pack.id} />
						<input
							class="text-xs"
							type="file"
							name="file"
							accept=".webp,.png,.jpg,.jpeg,.tgs,.webm"
							required
						/>
						<Button type="submit" size="sm" variant="outline" disabled={busy}
							>Добавить стикер</Button
						>
					</form>
				</section>
			{/each}
			<form class="flex max-w-md gap-2" onsubmit={handleForm}>
				<input type="hidden" name="action" value="createPack" />
				<Input
					name="title"
					placeholder="Название нового набора"
					aria-label="Название нового набора стикеров"
					required
					maxlength={120}
				/>
				<Button type="submit" size="sm" disabled={busy}
					><Plus class="h-3.5 w-3.5" /> Создать набор</Button
				>
			</form>
		</CardContent>
	</Card>

	<Card>
		<CardHeader><CardTitle>GIF</CardTitle></CardHeader>
		<CardContent class="space-y-5">
			<p class="text-xs text-muted-foreground">
				GIF хранятся как короткие mp4/webm-видео без звука. Наборы и отдельные GIF можно скрывать.
			</p>
			{#each data.assets.gifPacks as pack (pack.id)}
				<section class="rounded-xl border border-border/60 p-3">
					<div class="flex flex-wrap items-center gap-2">
						<Clapperboard class="h-4 w-4 text-muted-foreground" />
						<h3 class="text-sm font-semibold">{pack.title}</h3>
						<span class="text-[11px] text-muted-foreground">{pack.gifs.length} шт.</span>
						<span
							class="ml-auto text-[11px] {pack.isActive
								? 'text-emerald-600'
								: 'text-muted-foreground'}"
						>
							{pack.isActive ? 'Доступен пользователям' : 'Скрыт'}
						</span>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onclick={() => void toggleGifPack(pack.id, !pack.isActive)}
							disabled={busy}
						>
							{pack.isActive ? 'Скрыть' : 'Показать'}
						</Button>
					</div>
					<div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{#each pack.gifs as gif (gif.id)}
							<div
								class="rounded-xl border border-border/60 p-2 {gif.isActive ? '' : 'opacity-50'}"
							>
								<video
									src={gif.mediaUrl}
									class="h-40 w-full rounded-lg object-cover"
									autoplay
									loop
									muted
									playsinline
								></video>
								<div class="mt-2 flex items-center gap-2">
									<span class="min-w-0 flex-1 truncate text-xs font-medium">{gif.title}</span>
									<span
										class="text-[10px] {gif.isActive
											? 'text-emerald-600'
											: 'text-muted-foreground'}"
									>
										{gif.isActive ? 'Доступен' : 'Скрыт'}
									</span>
									<Button
										type="button"
										size="sm"
										variant="outline"
										onclick={() => void toggleGif(gif.id, !gif.isActive)}
										disabled={busy}
									>
										{gif.isActive ? 'Скрыть' : 'Показать'}
									</Button>
								</div>
							</div>
						{/each}
					</div>
					<form class="mt-3 flex max-w-xl flex-wrap items-center gap-2" onsubmit={handleForm}>
						<input type="hidden" name="action" value="createGif" />
						<input type="hidden" name="packId" value={pack.id} />
						<Label for={`gif-title-${pack.id}`}>Название</Label>
						<Input
							id={`gif-title-${pack.id}`}
							name="title"
							placeholder="GIF"
							maxlength={120}
							class="w-40"
						/>
						<input
							class="text-xs"
							type="file"
							name="file"
							accept=".mp4,.webm,video/mp4,video/webm"
							required
						/>
						<Button type="submit" size="sm" disabled={busy}
							><Clapperboard class="h-3.5 w-3.5" /> Добавить GIF</Button
						>
					</form>
				</section>
			{:else}
				<p class="text-xs text-muted-foreground">Наборы GIF пока не созданы.</p>
			{/each}
			<form class="flex max-w-md gap-2" onsubmit={handleForm}>
				<input type="hidden" name="action" value="createGifPack" />
				<Input
					name="title"
					placeholder="Название нового набора GIF"
					aria-label="Название нового набора GIF"
					required
					maxlength={120}
				/>
				<Button type="submit" size="sm" disabled={busy}
					><Plus class="h-3.5 w-3.5" /> Создать набор GIF</Button
				>
			</form>
		</CardContent>
	</Card>
</div>
