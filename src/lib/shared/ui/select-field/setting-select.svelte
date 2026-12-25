<script lang="ts">
	import { SlidersHorizontal } from '@lucide/svelte';
	import type { ComponentProps } from 'svelte';
	import SelectField from './select-field.svelte';
	let {
		value = $bindable(''),
		...props
	}: Omit<ComponentProps<typeof SelectField>, 'icon'> = $props();
</script>

<SelectField icon={SlidersHorizontal} bind:value {...props} />
