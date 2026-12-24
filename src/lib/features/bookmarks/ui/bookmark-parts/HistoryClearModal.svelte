<script lang="ts">
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';

	interface Props {
		open: boolean;
		alsoClearProgress: boolean;
		clearing: boolean;
		error: string | null;
		onConfirm: () => void;
		onCancel: () => void;
	}

	let {
		open = $bindable(),
		alsoClearProgress = $bindable(),
		clearing,
		error,
		onConfirm,
		onCancel
	}: Props = $props();
</script>

<ConfirmModal
	bind:open
	title={strings.history.clearConfirmTitle}
	description="Журнал сессий будет очищен. Сохранённые позиции в главах останутся, если не отметить пункт ниже."
	confirmLabel={strings.history.clearHistory}
	cancelLabel={strings.common.cancel}
	confirming={clearing}
	destructive
	{onConfirm}
	{onCancel}
>
	<label class="flex cursor-pointer items-center gap-2.5 py-1 text-xs text-muted-foreground">
		<input
			type="checkbox"
			bind:checked={alsoClearProgress}
			class="h-4 w-4 rounded border-input accent-destructive"
		/>
		<span>Также сбросить прогресс прослушивания всех глав</span>
	</label>
	{#if error}
		<p class="mt-2 text-sm text-destructive">{error}</p>
	{/if}
</ConfirmModal>
