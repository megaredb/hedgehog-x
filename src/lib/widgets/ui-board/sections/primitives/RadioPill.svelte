<script lang="ts">
	type Props = {
		name: string;
		value?: string;
		label?: string;
		checked?: boolean;
		disabled?: boolean;
		forceClass?: string;
	};

	let {
		name,
		value = 'all',
		label = 'Все',
		checked = undefined,
		disabled = false,
		forceClass = ''
	}: Props = $props();
</script>

<label class="radio-pill {forceClass}" class:radio-pill--disabled={disabled}>
	<input type="radio" {name} {value} {disabled} {checked} />
	{label}
</label>

<style>
	.radio-pill {
		display: flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
		border-radius: 8px;
		border: 1px solid var(--border);
		padding: 8px 12px;
		font-size: 12px;
		line-height: 1;
		white-space: nowrap;
		color: var(--foreground);
		transition:
			border-color 160ms ease,
			background-color 160ms ease;
	}
	.radio-pill:has(:checked) {
		border-color: var(--primary);
		background: color-mix(in oklab, var(--primary) 5%, transparent);
	}
	.radio-pill--disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}
</style>
