<script lang="ts">
	import { Pencil, X } from '@lucide/svelte';

	interface Props {
		onCancelEdit?: () => void;
	}

	let { onCancelEdit }: Props = $props();
</script>

<div
	class="mb-2 flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-[11px] text-primary"
	role="status"
>
	<span class="flex min-w-0 items-center gap-1.5">
		<Pencil class="h-3.5 w-3.5 shrink-0" />
		<span class="truncate">Редактирование сообщения</span>
	</span>
	<button
		type="button"
		class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-primary/15"
		onclick={onCancelEdit}
		aria-label="Отменить редактирование"><X class="h-3.5 w-3.5" /></button
	>
</div>
