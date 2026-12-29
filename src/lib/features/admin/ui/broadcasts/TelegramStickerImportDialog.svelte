<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import {
		TELEGRAM_STICKER_MAX_COUNT,
		type TelegramStickerPackPreview
	} from '$lib/entities/broadcast';
	import {
		buildBroadcastAssetBody,
		postBroadcastAssetAction,
		resolveTelegramImportTitle,
		TelegramStickerImportPreview
	} from './broadcast-asset-parts';

	interface Props {
		open?: boolean;
		initialUrl?: string;
		onStarted?: (packId: string, title: string) => void | Promise<void>;
	}

	let { open = $bindable(false), initialUrl = '', onStarted }: Props = $props();

	let url = $state('');
	let title = $state('');
	let preview = $state<TelegramStickerPackPreview | null>(null);
	let error = $state('');
	let busy = $state(false);
	let wasOpen = false;

	$effect(() => {
		if (open && !wasOpen) {
			url = initialUrl;
			title = '';
			preview = null;
			error = '';
			busy = false;
		}
		wasOpen = open;
	});

	function changeLink() {
		preview = null;
		title = '';
		error = '';
	}

	async function checkPack() {
		if (!url.trim()) return;
		busy = true;
		error = '';
		try {
			const payload = await postBroadcastAssetAction(
				buildBroadcastAssetBody({
					action: 'previewTelegramStickerPack',
					fields: { url: url.trim() }
				})
			);
			const next = payload.preview;
			if (!next) throw new Error('Некорректный ответ сервера');
			preview = next;
			if (!title.trim()) title = next.existingPackTitle ?? next.title;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Не удалось проверить набор';
			preview = null;
		} finally {
			busy = false;
		}
	}

	async function startImport() {
		if (!preview) return;
		busy = true;
		error = '';
		try {
			const payload = await postBroadcastAssetAction(
				buildBroadcastAssetBody({
					action: 'importTelegramStickerPack',
					fields: { url: url.trim(), title: title.trim() }
				})
			);
			const packId = typeof payload.packId === 'string' ? payload.packId : '';
			if (!packId) throw new Error('Сервер не вернул идентификатор набора');
			const resultTitle = resolveTelegramImportTitle(preview, title);
			open = false;
			preview = null;
			await onStarted?.(packId, resultTitle);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Не удалось запустить импорт';
		} finally {
			busy = false;
		}
	}
</script>

<BaseModal
	mobileDrawer
	bind:open
	title="Импорт стикеров из Telegram"
	description="Скопируем обычный публичный набор в R2 и добавим его в каталог стикеров чата."
	widthClass="sm:max-w-lg"
>
	<div class="space-y-4">
		<div class="space-y-1.5">
			<Label for="telegram-sticker-url">Ссылка на набор Telegram</Label>
			<Input
				id="telegram-sticker-url"
				bind:value={url}
				oninput={() => {
					if (preview) {
						preview = null;
						title = '';
					}
					error = '';
				}}
				placeholder="https://t.me/addstickers/..."
				disabled={busy}
				autocomplete="off"
			/>
			<p class="text-[11px] text-muted-foreground">
				Открывается только обычный публичный набор. Маски и кастомные emoji не поддерживаются.
			</p>
		</div>

		<div class="space-y-1.5">
			<Label for="telegram-sticker-title"
				>Название на сайте <span class="text-muted-foreground">— необязательно</span></Label
			>
			<Input
				id="telegram-sticker-title"
				bind:value={title}
				maxlength={120}
				placeholder="Как в Telegram"
				disabled={busy || Boolean(preview?.existingPackId)}
			/>
			{#if preview?.existingPackId}
				<p class="text-[11px] text-muted-foreground">Существующий набор сохранит своё название.</p>
			{/if}
		</div>

		{#if error}
			<Alert variant="error">{error}</Alert>
		{/if}

		{#if preview}
			<TelegramStickerImportPreview {preview} />
		{/if}

		<p class="text-[11px] text-muted-foreground">
			Поддерживаются WebP, TGS и WebM, до {TELEGRAM_STICKER_MAX_COUNT} стикеров в наборе. Лимиты Telegram:
			512 КБ / 64 КБ / 256 КБ по форматам.
		</p>
	</div>

	{#snippet footer()}
		{#if preview}
			<Button variant="outline" onclick={changeLink} loading={busy} disabled={busy}
				>Изменить ссылку</Button
			>
			<Button onclick={() => void startImport()} disabled={busy}>
				{busy ? 'Запускаем…' : preview.existingPackId ? 'Обновить из Telegram' : 'Импортировать'}
			</Button>
		{:else}
			<Button variant="outline" onclick={() => (open = false)} disabled={busy}>Отмена</Button>
			<Button onclick={() => void checkPack()} disabled={busy || !url.trim()}>
				{busy ? 'Проверяем…' : 'Проверить'}
			</Button>
		{/if}
	{/snippet}
</BaseModal>
