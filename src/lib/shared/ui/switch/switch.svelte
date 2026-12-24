<script lang="ts">
	import { Switch as SwitchPrimitive } from 'bits-ui';
	import { cn, type WithoutChildrenOrChild } from '$lib/shared/lib/cn';

	let {
		ref = $bindable(null),
		checked = $bindable(false),
		onCheckedChange,
		class: className,
		...restProps
	}: WithoutChildrenOrChild<SwitchPrimitive.RootProps> = $props();

	function handleCheckedChange(value: boolean) {
		checked = value;
		onCheckedChange?.(value);
		ref?.dispatchEvent(new Event('change', { bubbles: true }));
	}
</script>

<SwitchPrimitive.Root
	bind:ref
	bind:checked
	onCheckedChange={handleCheckedChange}
	data-slot="switch"
	class={cn(
		'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input max-sm:box-content max-sm:bg-clip-content max-sm:p-2.5',
		className
	)}
	{...restProps}
>
	<SwitchPrimitive.Thumb
		data-slot="switch-thumb"
		class={cn(
			'pointer-events-none block size-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0'
		)}
	/>
</SwitchPrimitive.Root>
