<script lang="ts">
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import {
		TELEGRAM_STICKER_MAX_COUNT,
		TELEGRAM_STICKER_FORMAT_LABELS,
		type TelegramStickerFormat,
		type TelegramStickerPackPreview
	} from '$lib/broadcasts/telegram-stickers';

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

	async function postAction(body: FormData): Promise<Record<string, unknown>> {
		const res = await fetch('/api/admin/broadcast-assets', { method: 'POST', body });
		const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
		if (!res.ok) {
			throw new Error(
				typeof payload?.message === 'string' ? payload.message : 'Не удалось выполнить запрос'
			);
		}
		return payload ?? {};
	}

	async function checkPack() {
		if (!url.trim()) return;
		busy = true;
		error = '';
		try {
			const body = new FormData();
			body.set('action', 'previewTelegramStickerPack');
			body.set('url', url.trim());
			const payload = await postAction(body);
			const next = payload.preview as TelegramStickerPackPreview | undefined;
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
			const body = new FormData();
			body.set('action', 'importTelegramStickerPack');
			body.set('url', url.trim());
			body.set('title', title.trim());
			const payload = await postAction(body);
			const packId = typeof payload.packId === 'string' ? payload.packId : '';
			if (!packId) throw new Error('Сервер не вернул идентификатор набора');
			const resultTitle = preview.existingPackTitle ?? (title.trim() || preview.title);
			open = false;
			preview = null;
			await onStarted?.(packId, resultTitle);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Не удалось запустить импорт';
		} finally {
			busy = false;
		}
	}

	function formatBytes(bytes: number): string {
		if (!bytes) return 'размер уточняется';
		if (bytes < 1024) return `${bytes} Б`;
		if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
		return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} МБ`;
	}

	const formatRows = $derived.by(() => {
		if (!preview) return [];
		return (Object.entries(preview.formats) as [TelegramStickerFormat, number][])
			.filter(([, count]) => count > 0)
			.map(([format, count]) => ({
				format,
				count,
				label: TELEGRAM_STICKER_FORMAT_LABELS[format]
			}));
	});
</script>

<BaseModal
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
			<p class="text-sm text-destructive" role="alert">{error}</p>
		{/if}

		{#if preview}
			<div class="space-y-2 rounded-xl border bg-muted/30 p-3" aria-live="polite">
				<div class="min-w-0">
					<p class="truncate text-sm font-semibold">{preview.title}</p>
					<p class="truncate text-[11px] text-muted-foreground">@{preview.name}</p>
				</div>
				<p class="text-xs text-muted-foreground">
					{preview.count} шт. ·
					{#each formatRows as row (row.format)}
						{row.label} {row.count} ·
					{/each}
					{formatBytes(preview.approxBytes)}
				</p>
				{#if preview.existingPackId}
					<p class="text-xs">
						Набор уже есть: «{preview.existingPackTitle ?? preview.title}». Обновим его: новые
						стикеры добавим, исчезнувшие скроем, старые сообщения и ваши настройки скрытия
						сохранятся.
					</p>
				{:else}
					<p class="text-xs">
						Будет создан новый набор. После импорта он появится в пикере чата трансляций.
					</p>
				{/if}
			</div>
		{/if}

		<p class="text-[11px] text-muted-foreground">
			Поддерживаются WebP, TGS и WebM, до {TELEGRAM_STICKER_MAX_COUNT} стикеров в наборе. Лимиты Telegram:
			512 КБ / 64 КБ / 256 КБ по форматам.
		</p>
	</div>

	{#snippet footer()}
		{#if preview}
			<Button variant="outline" onclick={changeLink} disabled={busy}>Изменить ссылку</Button>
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
