<script lang="ts">
	import * as Select from '$lib/shared/ui/select';
	import { cn } from '$lib/shared/lib/cn';
	import type { SelectFieldProps } from './types';

	let {
		icon: Icon,
		options = [],
		groups = [],
		value = $bindable(''),
		placeholder,
		id,
		name,
		required = false,
		disabled = false,
		ariaLabel,
		ariaLabelledby,
		width = 'auto',
		class: className,
		onValueChange
	}: SelectFieldProps = $props();

	const allOptions = $derived([...options, ...groups.flatMap((group) => group.options)]);
	const selectedLabel = $derived(
		allOptions.find((option) => option.value === value)?.label ?? placeholder ?? ''
	);
</script>

<Select.Root type="single" bind:value {name} {required} {disabled} {onValueChange}>
	<Select.Trigger
		{id}
		{disabled}
		size="default"
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		class={cn(
			'h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-xs',
			'outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50',
			width === 'full' ? 'w-full' : 'w-auto min-w-40',
			className
		)}
	>
		<span class="flex min-w-0 items-center gap-1.5">
			<Icon class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
			<span class="truncate">{selectedLabel}</span>
		</span>
	</Select.Trigger>
	<Select.Content>
		{#each groups as group (group.label)}
			<Select.Group>
				<Select.GroupHeading>{group.label}</Select.GroupHeading>
				{#each group.options as option (option.value)}
					<Select.Item value={option.value} label={option.label} disabled={option.disabled} />
				{/each}
			</Select.Group>
		{/each}
		{#each options as option (option.value)}
			<Select.Item value={option.value} label={option.label} disabled={option.disabled} />
		{/each}
	</Select.Content>
</Select.Root>
