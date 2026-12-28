<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import type { BroadcastStickerPack } from '$lib/entities/broadcast';
	import { stickerImportPercent, telegramPackUrl } from './asset-models';

	interface Props {
		pack: BroadcastStickerPack;
		busy: boolean;
		onresume: () => void;
		onopen: (url: string) => void;
	}

	let { pack, busy, onresume, onopen }: Props = $props();
</script>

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
					onclick={onresume}
					loading={busy}
					disabled={busy}>Продолжить</Button
				>
			</div>
			<div class="h-1.5 overflow-hidden rounded-full bg-muted">
				<div
					class="h-full rounded-full bg-primary transition-[width]"
					style={`width: ${stickerImportPercent(pack.importDone, pack.importTotal)}%`}
				></div>
			</div>
		{:else if pack.importState === 'failed'}
			<Alert variant="error">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="min-w-0 flex-1 text-xs">
						{pack.importError ?? 'Не удалось импортировать набор из Telegram.'}
					</span>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onclick={onresume}
						loading={busy}
						disabled={busy}>Повторить импорт</Button
					>
				</div>
			</Alert>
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
					loading={busy}
					disabled={busy}
					onclick={() => onopen(telegramPackUrl(pack))}>Обновить из Telegram</Button
				>
			</div>
		{/if}
	</div>
{/if}
