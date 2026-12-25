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
			'h-8 rounded-full border-border/70 bg-background px-3.5 text-sm font-medium text-foreground shadow-none transition-colors',
			'hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-8',
			'disabled:pointer-events-none disabled:opacity-50 [&_svg]:text-current [&_svg]:opacity-60',
			width === 'full' ? 'w-full' : 'w-auto min-w-40'
		)}
	>
		<span class="flex min-w-0 items-center gap-1.5">
			<Icon class="size-4 shrink-0" aria-hidden="true" />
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
