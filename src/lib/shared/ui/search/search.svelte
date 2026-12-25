<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import type { TabIcon } from '$lib/shared/ui/tabs';
	import { cn } from '$lib/shared/lib/cn';
	import { formControlClass, formControlHeightClass } from '$lib/shared/ui/field-classes';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = Omit<HTMLInputAttributes, 'value' | 'type' | 'oninput' | 'files'> & {
		value?: string;
		ariaLabel?: string;
		clearable?: boolean;
		clearLabel?: string;
		onValueChange?: (value: string) => void;
		onClear?: () => void;
		focusAfterClear?: boolean;
		stopInputPropagation?: boolean;
		inputEl?: HTMLInputElement | null;
		icon?: TabIcon;
		inputClass?: string;
		oninput?: (event: Event & { currentTarget: HTMLInputElement }) => void;
	};

	let {
		value = $bindable(''),
		ariaLabel,
		clearable = true,
		clearLabel = 'Очистить поиск',
		onValueChange,
		onClear,
		focusAfterClear = false,
		stopInputPropagation = false,
		inputEl = $bindable(null),
		icon = SearchIcon,
		class: className = '',
		inputClass = '',
		oninput,
		...restProps
	}: Props = $props();
	const Icon = $derived(icon);

	function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
		if (stopInputPropagation) event.stopPropagation();
		value = event.currentTarget.value;
		onValueChange?.(value);
		oninput?.(event);
	}

	function clearSearch() {
		value = '';
		onValueChange?.('');
		onClear?.();
		if (focusAfterClear) inputEl?.focus();
	}
</script>

<search data-slot="search" aria-label={ariaLabel} class={cn('relative', className)}>
	<span
		class="pointer-events-none absolute top-1/2 left-3.5 z-10 -translate-y-1/2 text-muted-foreground"
		aria-hidden="true"
	>
		<Icon class="size-4" aria-hidden="true" />
	</span>
	<input
		bind:this={inputEl}
		bind:value
		type="search"
		aria-label={ariaLabel}
		{...restProps}
		oninput={handleInput}
		class={cn(
			formControlClass,
			formControlHeightClass,
			'w-full min-w-0 rounded-full border-0 bg-background px-3.5 py-1.5 text-base shadow-none ring-1 ring-input md:text-sm',
			'pl-10',
			clearable && value ? 'pr-10' : '',
			'[&::-webkit-search-cancel-button]:appearance-none',
			inputClass
		)}
	/>
	{#if clearable && value}
		<button
			type="button"
			class="absolute top-1/2 right-1 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-sm:h-11 max-sm:w-11"
			aria-label={clearLabel}
			onclick={clearSearch}
		>
			<XIcon class="size-4" aria-hidden="true" />
		</button>
	{/if}
</search>
