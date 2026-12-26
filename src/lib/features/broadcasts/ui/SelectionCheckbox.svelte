<script lang="ts">
	interface Props {
		checked: boolean;
		indeterminate?: boolean;
		disabled?: boolean;
		ariaLabel: string;
		/** Return false when the parent rejected the toggle (e.g. program limit reached). */
		onchange: (checked: boolean, shiftKey: boolean) => boolean | void;
	}

	let { checked, indeterminate = false, disabled = false, ariaLabel, onchange }: Props = $props();
	let input = $state<HTMLInputElement | null>(null);
	let shiftKeyPressed = false;

	$effect(() => {
		if (input) input.indeterminate = Boolean(indeterminate) && !checked;
	});

	function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
		const accepted = onchange(event.currentTarget.checked, shiftKeyPressed);
		if (accepted === false) {
			// The parent keeps the old selection: reflect it back after the browser toggled the box.
			event.currentTarget.checked = checked;
			event.currentTarget.indeterminate = Boolean(indeterminate) && !checked;
		}
	}
</script>

<input
	bind:this={input}
	type="checkbox"
	{checked}
	{disabled}
	aria-label={ariaLabel}
	class="h-4 w-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
	onmousedown={(event) => {
		shiftKeyPressed = event.shiftKey;
		if (event.shiftKey) event.preventDefault();
	}}
	onclick={(event) => (shiftKeyPressed = event.shiftKey)}
	onchange={handleChange}
/>
