<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';

	interface Props {
		title?: string;
		action: string;
		packId: string;
		inputId: string;
		busy: boolean;
		toggleLabel: string;
		toggleDisabled?: boolean;
		deleteDisabled?: boolean;
		onrename: (event: SubmitEvent) => void;
		ontoggle: () => void;
		ondelete: () => void;
	}

	let {
		title = $bindable(''),
		action,
		packId,
		inputId,
		busy,
		toggleLabel,
		toggleDisabled = false,
		deleteDisabled = false,
		onrename,
		ontoggle,
		ondelete
	}: Props = $props();
</script>

<form class="flex flex-wrap items-end gap-2" onsubmit={onrename}>
	<input type="hidden" name="action" value={action} />
	<input type="hidden" name="id" value={packId} />
	<div class="min-w-44 flex-1">
		<Label for={inputId} class="text-[11px]">Название набора</Label>
		<Input id={inputId} name="title" bind:value={title} required maxlength={120} />
	</div>
	<Button type="submit" size="sm" loading={busy} disabled={busy}>Переименовать</Button>
	<Button
		type="button"
		size="sm"
		variant="outline"
		onclick={ontoggle}
		loading={busy}
		disabled={busy || toggleDisabled}>{toggleLabel}</Button
	>
	<Button
		type="button"
		size="sm"
		variant="destructive"
		onclick={ondelete}
		loading={busy}
		disabled={busy || deleteDisabled}>Удалить набор</Button
	>
</form>
