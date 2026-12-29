<script lang="ts">
	import { CalendarDays, ChevronDown, Clock } from '@lucide/svelte';
	import { cn } from '$lib/shared/lib/cn';
	import { strings } from '$lib/shared/constants';
	import type { DateTimePickerMode } from '$lib/shared/ui/date-time-picker-utils';

	interface Props {
		label: string;
		mode: DateTimePickerMode;
		value: string;
		displayValue: string;
		inputValue: string;
		open: boolean;
		name: string;
		required: boolean;
		onopen: () => void;
		disabled?: boolean;
	}

	let {
		label,
		mode,
		value,
		displayValue,
		inputValue,
		open,
		name,
		required,
		onopen,
		disabled = false
	}: Props = $props();

	let wrapperEl = $state<HTMLElement | null>(null);
	let hiddenInput = $state<HTMLInputElement | null>(null);
	const triggerId = $props.id();

	/** Dispatches the native form events listeners expect after a value change. */
	export function notifyFormChange() {
		const target = hiddenInput ?? wrapperEl;
		target?.dispatchEvent(new Event('input', { bubbles: true }));
		target?.dispatchEvent(new Event('change', { bubbles: true }));
	}
</script>

<div bind:this={wrapperEl} class="space-y-1.5">
	{#if label}
		<label for={triggerId} class="text-xs font-medium">{label}</label>
	{/if}
	<button
		id={triggerId}
		type="button"
		{disabled}
		class="flex h-8 w-full min-w-0 items-center gap-2 rounded-full border-0 bg-background px-3.5 py-1.5 text-left text-sm shadow-none ring-1 ring-input transition outline-none hover:bg-muted/40 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 max-sm:h-11"
		aria-haspopup="dialog"
		aria-expanded={open}
		onclick={onopen}
	>
		{#if mode === 'time'}
			<Clock class="h-4 w-4 shrink-0 text-primary" />
		{:else}
			<CalendarDays class="h-4 w-4 shrink-0 text-primary" />
		{/if}
		<span class={cn('min-w-0 truncate', !value && 'text-muted-foreground')}>
			{value
				? displayValue
				: mode === 'date'
					? strings.ui.pickDate
					: mode === 'time'
						? strings.ui.pickTime
						: strings.ui.pickDateTime}
		</span>
		<ChevronDown class="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
	</button>

	{#if name}
		<input bind:this={hiddenInput} type="hidden" {name} value={inputValue} {required} />
	{/if}
</div>
