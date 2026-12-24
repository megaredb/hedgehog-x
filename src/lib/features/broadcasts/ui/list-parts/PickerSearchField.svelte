<script lang="ts">
	import { Search, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		value?: string;
		placeholder: string;
		ariaLabel: string;
		type?: 'text' | 'search';
		/** The admin dirty-guard listens for bubbling input events; pickers inside forms stop them. */
		stopInputPropagation?: boolean;
		onkeydown?: (event: KeyboardEvent) => void;
		focusAfterClear?: boolean;
		class?: string;
	}

	let {
		value = $bindable(''),
		placeholder,
		ariaLabel,
		type = 'text',
		stopInputPropagation = false,
		onkeydown,
		focusAfterClear = false,
		class: className = ''
	}: Props = $props();

	let inputEl = $state<HTMLInputElement | null>(null);

	function clear() {
		value = '';
		if (focusAfterClear) inputEl?.focus();
	}
</script>

<div class="relative {className}">
	<Search
		class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
	/>
	<input
		bind:this={inputEl}
		bind:value
		oninput={stopInputPropagation ? (event) => event.stopPropagation() : undefined}
		onkeydown={(event) => onkeydown?.(event)}
		{type}
		{placeholder}
		aria-label={ariaLabel}
		autocomplete="off"
		spellcheck="false"
		class="h-9 w-full rounded-lg border border-input bg-background pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
	/>
	{#if value}
		<button
			type="button"
			class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
			aria-label={strings.broadcasts.pickerSearchClearAria}
			onclick={clear}
		>
			<X class="h-3.5 w-3.5" />
		</button>
	{/if}
</div>
