<script lang="ts">
	interface Props {
		checked?: boolean;
		label: string;
		description?: string;
	}

	let { checked = $bindable(false), label, description = '' }: Props = $props();
</script>

<label
	class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-left text-xs"
>
	<input
		type="checkbox"
		bind:checked
		class="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-destructive"
	/>
	<span class="space-y-0.5">
		<span class="block font-medium text-foreground">{label}</span>
		{#if description}
			<span class="block text-[11px] text-muted-foreground">{description}</span>
		{/if}
	</span>
</label>
