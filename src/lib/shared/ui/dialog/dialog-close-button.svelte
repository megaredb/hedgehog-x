<script lang="ts">
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '$lib/shared/ui/button/index.js';
	import { strings } from '$lib/shared/constants';

	let {
		label = strings.common.close,
		dataSlot = 'dialog-close'
	}: { label?: string; dataSlot?: string } = $props();
</script>

<DialogPrimitive.Close data-slot={dataSlot}>
	{#snippet child({ props })}
		<Button variant="ghost" class="absolute top-4 right-4" size="icon-sm" {...props}>
			<XIcon />
			<span class="sr-only">{label}</span>
		</Button>
	{/snippet}
</DialogPrimitive.Close>
