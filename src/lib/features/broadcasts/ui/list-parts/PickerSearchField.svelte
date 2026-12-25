<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { Search } from '$lib/shared/ui/search';

	interface Props {
		value?: string;
		placeholder: string;
		ariaLabel: string;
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
		stopInputPropagation = false,
		onkeydown,
		focusAfterClear = false,
		class: className = ''
	}: Props = $props();
</script>

<Search
	bind:value
	{placeholder}
	{ariaLabel}
	{stopInputPropagation}
	{focusAfterClear}
	{onkeydown}
	class={className}
	clearLabel={strings.broadcasts.pickerSearchClearAria}
/>
