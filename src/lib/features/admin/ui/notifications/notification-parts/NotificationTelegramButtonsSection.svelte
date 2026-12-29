<script lang="ts">
	import { enhance } from '$app/forms';
	import type { TelegramButtonOrigins, TelegramButtonSettings } from '$lib/entities/notification';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { telegramButtonGroups } from './notifications';
	import TelegramButtonRow from './TelegramButtonRow.svelte';

	let {
		telegramButtons,
		origins
	}: {
		telegramButtons: TelegramButtonSettings;
		origins: TelegramButtonOrigins;
	} = $props();

	let savingTelegramButtons = $state(false);
	const groups = $derived(telegramButtonGroups(telegramButtons));
</script>

<section class="space-y-3">
	<div>
		<h2 class="text-lg font-semibold">Кнопки Telegram</h2>
		<p class="text-xs text-muted-foreground">
			Подписи и видимость встроенных кнопок в Telegram-уведомлениях. Изменения применяются к новым
			отправкам; уже поставленные в очередь сообщения сохраняют свой снимок кнопок.
		</p>
	</div>
	<Card>
		<CardContent class="p-4 sm:p-5">
			<form
				method="POST"
				action="?/saveTelegramButtons"
				use:enhance={() => {
					savingTelegramButtons = true;
					return async ({ update }) => {
						try {
							await update({ reset: false });
						} finally {
							savingTelegramButtons = false;
						}
					};
				}}
				class="space-y-4"
			>
				<div
					class="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
				>
					<span>
						Основное зеркало:
						<span class="font-medium break-all text-foreground"
							>{origins.primary ?? 'не задано'}</span
						>
					</span>
					<span>
						RU-зеркало:
						<span class="font-medium break-all text-foreground">{origins.ru ?? 'не задано'}</span>
					</span>
					{#if !origins.primary || !origins.ru}
						<span class="text-warning-600 dark:text-warning-400"
							>Без адреса зеркала его кнопка не отправляется.</span
						>
					{/if}
				</div>

				<div class="grid gap-3 lg:grid-cols-2">
					{#each groups as group (group.key)}
						<fieldset class="min-w-0 rounded-xl border border-border/60 p-3">
							<legend class="px-1 text-sm font-semibold">{group.legend}</legend>
							<p class="text-xs text-muted-foreground">{group.hint}</p>
							<div class="mt-3 space-y-2">
								{#each group.rows as row (row.textId)}
									<TelegramButtonRow {row} />
								{/each}
							</div>
						</fieldset>
					{/each}
				</div>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="max-w-xl text-xs text-muted-foreground">
						До 64 символов на подпись. Каждая из четырёх кнопок включается отдельно; подпись
						выключенной кнопки всё равно должна быть заполнена.
					</p>
					<Button type="submit" loading={savingTelegramButtons} disabled={savingTelegramButtons}>
						{savingTelegramButtons ? 'Сохраняем…' : 'Сохранить настройки кнопок'}
					</Button>
				</div>
			</form>
		</CardContent>
	</Card>
</section>
