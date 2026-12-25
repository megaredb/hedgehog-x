<script lang="ts">
	import { ListFilter } from '@lucide/svelte';
	import type { ComponentProps } from 'svelte';
	import SelectField from './select-field.svelte';
	import { cn } from '$lib/shared/lib/cn';
	let {
		value = $bindable(''),
		class: className,
		...props
	}: Omit<ComponentProps<typeof SelectField>, 'icon'> = $props();
</script>

<SelectField
	icon={ListFilter}
	bind:value
	{...props}
	class={cn(
		'h-8 rounded-full border-border/70 bg-background px-3.5 text-sm font-medium text-foreground shadow-none transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-8 data-[state=open]:border-primary data-[state=open]:bg-primary data-[state=open]:text-primary-foreground [&_svg]:text-current [&_svg]:opacity-60',
		className
	)}
/>
