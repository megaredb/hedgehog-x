<script lang="ts">
	import { Copy, Trash2, X } from '@lucide/svelte';

	interface Props {
		count: number;
		deleting: boolean;
		onCancel: () => void;
		onCopy: () => void;
		onDelete: () => void;
	}

	let { count, deleting, onCancel, onCopy, onDelete }: Props = $props();
</script>

<div class="flex shrink-0 items-center gap-2 border-t border-border/40 bg-card/95 px-3 py-2">
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
		onclick={onCancel}
		aria-label="Отменить выбор"><X class="h-4 w-4" /></button
	>
	<span class="min-w-0 flex-1 text-xs font-medium">Выбрано: {count}</span>
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
		onclick={onCopy}
		disabled={count === 0}
		aria-label="Копировать выбранные сообщения"><Copy class="h-3.5 w-3.5" /></button
	>
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-destructive transition hover:bg-destructive/10 disabled:opacity-40"
		onclick={onDelete}
		disabled={count === 0 || deleting}
		aria-label="Удалить выбранные сообщения"><Trash2 class="h-3.5 w-3.5" /></button
	>
</div>
