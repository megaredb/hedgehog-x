<script lang="ts">
	import * as Select from '$lib/shared/ui/select';

	type Props = {
		value?: string;
		placeholder?: string;
		disabled?: boolean;
		invalid?: boolean;
		label?: string;
		class?: string;
	};

	let {
		value = '',
		placeholder = 'Выберите книгу',
		disabled = false,
		invalid = false,
		label = 'Книга',
		class: className = 'w-52'
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	let selected = $state(value);

	const items = [
		{ value: 'overlord', label: 'Владыка' },
		{ value: 'hobbit', label: 'Хоббит' },
		{ value: 'dune', label: 'Дюна' }
	];
</script>

<Select.Root type="single" bind:value={selected} {items}>
	<Select.Trigger
		aria-label={label}
		{disabled}
		aria-invalid={invalid || undefined}
		class={className}
	>
		<Select.Value {placeholder} />
	</Select.Trigger>
	<Select.Content>
		{#each items as item (item.value)}
			<Select.Item value={item.value} label={item.label} />
		{/each}
	</Select.Content>
</Select.Root>
