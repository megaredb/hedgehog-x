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
		disallowPast: boolean;
		onnow: () => void;
		oncancel: () => void;
		onconfirm: () => void;
		showSelection?: boolean;
	}

	let {
		draft,
		mode,
		minDate,
		disallowPast,
		onnow,
		oncancel,
		onconfirm,
		showSelection = true
	}: Props = $props();

	const invalid = $derived(isPickerDraftBeforeMin(draft, minDate, mode));
</script>

<div class="flex w-full flex-wrap items-center justify-between gap-3">
	<div class="flex flex-col gap-1">
		<div class="flex flex-wrap items-center gap-2 {showSelection ? '' : 'hidden'}">
			<span
				class="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-2 font-mono text-xs font-semibold"
			>
				<Check class="h-3.5 w-3.5 text-primary" />
				{formatPickerDateDisplay(draft, mode)}
			</span>
			{#if mode === 'datetime'}
				<button
					type="button"
					class="inline-flex min-h-11 items-center rounded-full px-2 text-[11px] font-medium text-primary transition outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
					onclick={onnow}>{disallowPast ? strings.ui.nearestBtn : strings.ui.nowBtn}</button
				>
			{/if}
		</div>
		{#if invalid}
			<span class="text-[11px] text-destructive">{strings.ui.pickFutureTimeError}</span>
		{/if}
	</div>
	<div class="ml-auto flex items-center gap-2">
		<Button type="button" variant="outline" onclick={oncancel}>{strings.common.cancel}</Button>
		<Button type="button" disabled={invalid} onclick={onconfirm}>{strings.ui.doneBtn}</Button>
	</div>
</div>
