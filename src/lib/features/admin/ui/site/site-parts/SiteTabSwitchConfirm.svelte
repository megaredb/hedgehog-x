<script lang="ts">
	import { ConfirmModal } from '$lib/shared/ui/overlay';

	let {
		open = $bindable(false),
		onConfirm,
		onCancel
	}: { open?: boolean; onConfirm: () => void; onCancel: () => void } = $props();
</script>

<ConfirmModal
	bind:open
	title="Есть несохранённые изменения"
	description="Переключить вкладку без сохранения внесённых изменений?"
	confirmLabel="Переключить без сохранения"
	cancelLabel="Остаться на вкладке"
	destructive={true}
	{onConfirm}
	{onCancel}
/>
