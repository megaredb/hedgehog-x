<script lang="ts">
	import { Check, X } from '@lucide/svelte';

	interface Props {
		cancelAriaLabel: string;
		confirmLabel: string;
		confirmDisabled: boolean;
		label?: string;
		onCancel: () => void;
		onConfirm: () => void;
	}

	let { cancelAriaLabel, confirmLabel, confirmDisabled, label, onCancel, onConfirm }: Props =
		$props();
</script>

<div class="mb-2 flex items-center justify-between gap-2">
	<button
		type="button"
		class="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
		onclick={onCancel}
		aria-label={cancelAriaLabel}
	>
		<X class="h-4 w-4" />
	</button>
	{#if label}
		<span class="text-[10px] font-semibold text-muted-foreground">{label}</span>
	{/if}
	<button
		type="button"
		class="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[10px] font-semibold text-primary-foreground disabled:opacity-40"
		disabled={confirmDisabled}
		onclick={onConfirm}
	>
		<Check class="h-3 w-3" />
		{confirmLabel}
	</button>
</div>
