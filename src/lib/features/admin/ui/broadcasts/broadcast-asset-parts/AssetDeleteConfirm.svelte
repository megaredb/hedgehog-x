<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { deleteConfirmDescription, type AssetDeleteTarget } from './asset-models';

	interface Props {
		target: AssetDeleteTarget | null;
		busy: boolean;
		onconfirm: () => void;
		oncancel: () => void;
	}

	let { target, busy, onconfirm, oncancel }: Props = $props();

	const description = $derived(deleteConfirmDescription(target));
</script>

{#if target}
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3"
		role="alertdialog"
		aria-label="Подтверждение удаления"
	>
		<div>
			<p class="text-sm font-semibold">Удалить без возможности восстановления?</p>
			<p class="text-xs text-muted-foreground">{description}</p>
		</div>
		<div class="flex gap-2">
			<Button variant="destructive" size="sm" onclick={onconfirm} loading={busy} disabled={busy}
				>Удалить</Button
			>
			<Button variant="outline" size="sm" onclick={oncancel} disabled={busy}>Отмена</Button>
		</div>
	</div>
{/if}
