<script lang="ts">
	import type { TelegramStickerPackPreview } from '$lib/entities/broadcast';
	import { formatTelegramImportBytes, telegramImportFormatRows } from './telegram-import';

	interface Props {
		preview: TelegramStickerPackPreview;
	}

	let { preview }: Props = $props();

	const formatRows = $derived(telegramImportFormatRows(preview));
	const bytesLabel = $derived(formatTelegramImportBytes(preview.approxBytes));
</script>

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
		{bytesLabel}
	</p>
	{#if preview.existingPackId}
		<p class="text-xs">
			Набор уже есть: «{preview.existingPackTitle ?? preview.title}». Обновим его: новые стикеры
			добавим, исчезнувшие скроем, старые сообщения и ваши настройки скрытия сохранятся.
		</p>
	{:else}
		<p class="text-xs">
			Будет создан новый набор. После импорта он появится в пикере чата трансляций.
		</p>
	{/if}
</div>
