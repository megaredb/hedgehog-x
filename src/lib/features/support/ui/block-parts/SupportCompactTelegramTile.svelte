<script lang="ts">
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';

	let { onOpen }: { onOpen: () => void } = $props();
</script>

<button
	type="button"
	onclick={onOpen}
	class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left transition hover:border-info-500/40 hover:bg-info-500/5"
>
	<div
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-500/10 text-info-500"
	>
		<TelegramIcon size={18} />
	</div>
	<div class="min-w-0">
		<p class="truncate text-xs font-semibold text-foreground">Telegram</p>
		<p class="truncate text-[11px] text-muted-foreground">{strings.support.openQrLabel}</p>
	</div>
</button>
