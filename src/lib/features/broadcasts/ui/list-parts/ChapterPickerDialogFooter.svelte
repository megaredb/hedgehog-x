<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
	import {
		formatPickerChapterAccCount,
		formatPickerChapterCount,
		formatPickerVolumeCount
	} from './picker-format';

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

	let {
		selectedCount,
		selectedVolumes,
		limitNotice,
		availableSlots,
		mode,
		remaining,
		onClose,
		onConfirm
	}: Props = $props();

	const confirmLabel = $derived(
		selectedCount === 0
			? strings.broadcasts.programDialogAddEmpty
			: mode === 'edit'
				? strings.broadcasts.programDialogApply(formatPickerChapterAccCount(selectedCount))
				: strings.broadcasts.programDialogAdd(formatPickerChapterAccCount(selectedCount))
	);
</script>

<div
	class="flex shrink-0 flex-col items-stretch justify-between gap-3 border-t border-border/60 bg-muted/20 px-5 py-3 sm:flex-row sm:items-center sm:px-6"
>
	<div class="min-w-0 text-xs text-muted-foreground" aria-live="polite">
		{#if selectedCount > 0}
			{strings.broadcasts.selectedLabel}
			<strong class="font-semibold text-foreground">
				{formatPickerVolumeCount(selectedVolumes)} · {formatPickerChapterCount(selectedCount)}
			</strong>
		{:else}
			{strings.broadcasts.programDialogNothingSelected}
		{/if}
		{#if limitNotice}
			<p class="mt-1 text-[11px] text-destructive" role="alert">{limitNotice}</p>
		{:else if availableSlots > 0 && (mode === 'edit' || remaining < MAX_BROADCAST_ITEMS)}
			<p class="mt-1 text-[11px] text-muted-foreground">
				{strings.broadcasts.programDialogRemaining(formatPickerChapterAccCount(availableSlots))}
			</p>
		{/if}
	</div>
	<div class="flex shrink-0 flex-wrap items-center justify-end gap-2">
		<Button type="button" variant="ghost" size="sm" onclick={onClose}>
			{strings.common.cancel}
		</Button>
		<Button type="button" size="sm" disabled={selectedCount === 0} onclick={onConfirm}>
			{confirmLabel}
		</Button>
	</div>
</div>
