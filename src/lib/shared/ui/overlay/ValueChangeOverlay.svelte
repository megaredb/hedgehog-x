<script lang="ts">
	import { fade, scale } from 'svelte/transition';
	import { VALUE_CHANGE_VISIBLE_MS, findChangedValue, type SupervisedValue } from './value-change';

	interface Props {
		supervisedValues: (string | number)[];
	}

	let { supervisedValues }: Props = $props();

	let isVisible = $state(false);
	let displayValue = $state<SupervisedValue | null>(null);

	let timeout: ReturnType<typeof setTimeout> | undefined;
	let previousValues: SupervisedValue[] = [];
	let isFirstRun = true;

	$effect(() => {
		const currentValues = supervisedValues;
		const changedValue = findChangedValue(previousValues, currentValues);
		previousValues = [...currentValues];

		if (isFirstRun) {
			isFirstRun = false;
			return;
		}
		if (changedValue === null) return;

		displayValue = changedValue;
		isVisible = true;
		clearTimeout(timeout);
		timeout = setTimeout(() => {
			isVisible = false;
		}, VALUE_CHANGE_VISIBLE_MS);
	});

	$effect(() => () => clearTimeout(timeout));
</script>

{#if isVisible}
	<div
		transition:fade={{ duration: 150 }}
		class="pointer-events-none absolute inset-0 z-50 flex items-center justify-center select-none"
	>
		<div
			transition:scale={{ duration: 150, start: 0.85 }}
			class="relative flex items-center justify-center"
		>
			<div
				class="pointer-events-none absolute -inset-4 -z-10 rounded-full bg-primary/30 blur-xl"
			></div>

			<span class="font-mono text-4xl font-bold text-primary tabular-nums">
				{displayValue}
			</span>
		</div>
	</div>
{/if}
