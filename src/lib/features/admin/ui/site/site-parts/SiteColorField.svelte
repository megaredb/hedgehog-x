<script lang="ts">
	let {
		label,
		ariaLabel,
		value = $bindable('')
	}: { label: string; ariaLabel: string; value?: string } = $props();
</script>

<label class="space-y-1 text-[11px] text-muted-foreground">
	<span>{label}</span>
	<span class="flex items-center gap-1.5">
		<input
			type="color"
			bind:value
			class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
			aria-label={ariaLabel}
		/>
		<input
			bind:value
			maxlength="7"
			class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
		/>
	</span>
</label>
