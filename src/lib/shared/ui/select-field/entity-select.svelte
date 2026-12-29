<script lang="ts">
	import { ListTree } from '@lucide/svelte';
	import type { ComponentProps } from 'svelte';
	import SelectField from './select-field.svelte';
	let {
		value = $bindable(''),
		...props
	}: Omit<ComponentProps<typeof SelectField>, 'icon'> = $props();
</script>

<SelectField icon={ListTree} bind:value {...props} />
