<script lang="ts">
	import { setContext } from 'svelte';
	import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';

	let { open = $bindable(false), ...restProps }: DropdownMenuPrimitive.RootProps = $props();
	setContext('dsh-dropdown-menu-open', {
		close: () => {
			open = false;
		},
		isOpen: () => open
	});
</script>

<DropdownMenuPrimitive.Root bind:open {...restProps} />
