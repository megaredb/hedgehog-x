<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		value: number;
		disabled: boolean;
		ariaValueText: string;
		onInput: (value: number) => void;
		onChange: () => void;
	}

	let { value, disabled, ariaValueText, onInput, onChange }: Props = $props();
	let inputEl = $state<HTMLInputElement | null>(null);

	/** Lets the parent return keyboard focus after a pointer seek without scrolling. */
	export function focus(options?: FocusOptions) {
		inputEl?.focus(options);
	}
</script>

<input
	bind:this={inputEl}
	type="range"
	min="0"
	max="100"
	step="0.1"
	{value}
	{disabled}
	aria-label={strings.player.seekAria}
	aria-valuetext={ariaValueText}
	aria-orientation="horizontal"
	aria-valuenow={value}
	class="seek-range-input pointer-events-none absolute inset-0 z-20 h-full w-full opacity-0"
	oninput={(event) => onInput(Number(event.currentTarget.value))}
	onchange={onChange}
/>

<style>
	/*
	 * The native range stays keyboard-accessible. Pointer drags are handled by the
	 * wrapper so a vertical pull can switch to precise (zoomed) seeking mid-drag;
	 * the invisible thumb keeps the same 14px travel as the visual thumb.
	 */
	.seek-range-input {
		-webkit-appearance: none;
		appearance: none;
		background: transparent;
		border: 0;
		padding: 0;
		margin: 0;
	}

	.seek-range-input::-webkit-slider-runnable-track {
		height: 2px;
		background: transparent;
	}

	.seek-range-input::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}

	.seek-range-input::-moz-range-track {
		height: 2px;
		background: transparent;
	}

	.seek-range-input::-moz-range-thumb {
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}
</style>
