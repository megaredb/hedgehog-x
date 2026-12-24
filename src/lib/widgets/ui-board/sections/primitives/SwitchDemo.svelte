<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';

	type Props = {
		checked?: boolean;
		disabled?: boolean;
		invalid?: boolean;
		ok?: boolean;
		label?: string;
	};

	let {
		checked = false,
		disabled = false,
		invalid = false,
		ok = false,
		label = 'Настройка'
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	let on = $state(checked);
</script>

<span class="switch-cell">
	<Switch
		bind:checked={on}
		{disabled}
		aria-label={label}
		aria-invalid={invalid || undefined}
		class={invalid
			? 'border-destructive/70 data-[state=checked]:bg-destructive data-[state=unchecked]:bg-destructive/15'
			: ok
				? 'border-success-500/60 data-[state=checked]:bg-success-600'
				: ''}
	/>
	{#if ok}
		<Check class="size-4 text-success-600 dark:text-success-400" aria-hidden="true" />
	{/if}
</span>

<style>
	.switch-cell {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
</style>
