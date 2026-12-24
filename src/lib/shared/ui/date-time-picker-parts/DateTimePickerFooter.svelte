<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		formatPickerDateDisplay,
		isPickerDraftBeforeMin,
		type DateTimePickerMode
	} from '$lib/shared/ui/date-time-picker-utils';

	interface Props {
		draft: Date;
		mode: DateTimePickerMode;
		minDate: Date | null;
		oncancel: () => void;
		onconfirm: () => void;
	}

	let { draft, mode, minDate, oncancel, onconfirm }: Props = $props();

	const invalid = $derived(isPickerDraftBeforeMin(draft, minDate, mode));
</script>

<div class="flex w-full flex-wrap items-center justify-between gap-3">
	<div class="flex flex-col gap-1">
		<span
			class="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs font-semibold"
		>
			<Check class="h-3.5 w-3.5 text-primary" />
			{formatPickerDateDisplay(draft, mode)}
		</span>
		{#if invalid}
			<span class="text-[11px] text-destructive">{strings.ui.pickFutureTimeError}</span>
		{/if}
	</div>
	<div class="ml-auto flex items-center gap-2">
		<Button type="button" variant="outline" onclick={oncancel}>{strings.common.cancel}</Button>
		<Button type="button" disabled={invalid} onclick={onconfirm}>{strings.ui.doneBtn}</Button>
	</div>
</div>
