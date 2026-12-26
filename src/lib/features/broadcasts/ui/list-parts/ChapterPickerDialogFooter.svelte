<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { formatPickerChapterAccCount } from './picker-format';

	interface Props {
		selectedCount: number;
		selectedVolumes: number;
		limitNotice: string;
		availableSlots: number;
		mode: 'add' | 'edit';
		remaining: number;
		onClose: () => void;
		onConfirm: () => void;
	}

	let { selectedCount, limitNotice, onConfirm }: Props = $props();

	const confirmLabel = $derived(
		selectedCount === 0
			? strings.broadcasts.pickAction
			: `${strings.broadcasts.pickAction} ${formatPickerChapterAccCount(selectedCount)}`
	);
</script>

<div class="flex shrink-0 justify-end border-t border-border/60 bg-muted/20 px-5 py-3 sm:px-6">
	{#if limitNotice}
		<p class="mr-auto min-w-0 text-[11px] text-destructive" role="alert">{limitNotice}</p>
	{/if}
	<Button type="button" size="sm" disabled={selectedCount === 0} onclick={onConfirm}>
		{confirmLabel}
	</Button>
</div>
