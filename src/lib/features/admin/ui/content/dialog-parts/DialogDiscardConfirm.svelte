<script lang="ts">
	import { ConfirmModal } from '$lib/shared/ui/overlay';

	interface Props {
		open?: boolean;
		title?: string;
		description?: string;
		confirmLabel?: string;
		cancelLabel?: string;
		onConfirm: () => void;
		onCancel?: () => void;
	}

	let {
		open = $bindable(false),
		title = 'Есть несохранённые изменения',
		description = 'Закрыть окно без сохранения внесённых изменений?',
		confirmLabel = 'Закрыть без сохранения',
		cancelLabel = 'Продолжить редактирование',
		onConfirm,
		onCancel
	}: Props = $props();

	function handleCancel() {
		open = false;
		onCancel?.();
	}
</script>

<ConfirmModal
	bind:open
	{title}
	{description}
	{confirmLabel}
	{cancelLabel}
	destructive={true}
	{onConfirm}
	onCancel={handleCancel}
/>
