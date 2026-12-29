<script lang="ts">
	import { ArrowUpDown } from '@lucide/svelte';
	import type { ComponentProps } from 'svelte';
	import SelectField from './select-field.svelte';
	let {
		value = $bindable(''),
		...props
	}: Omit<ComponentProps<typeof SelectField>, 'icon'> = $props();
</script>

<SelectField icon={ArrowUpDown} bind:value {...props} />
