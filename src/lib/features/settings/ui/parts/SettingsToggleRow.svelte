<script lang="ts">
	import { Switch } from '$lib/shared/ui/switch';

	interface Props {
		id: string;
		label: string;
		description: string;
		checked: boolean;
		onCheckedChange: (checked: boolean) => void;
		disabled?: boolean;
		ariaLabel?: string;
	}

	let {
		id,
		label,
		description,
		checked,
		onCheckedChange,
		disabled = false,
		ariaLabel
	}: Props = $props();
</script>

<div class="flex items-center justify-between gap-4">
	<div class="space-y-0.5">
		<label for={id} class="cursor-pointer text-sm font-medium">{label}</label>
		<p class="text-xs text-muted-foreground">{description}</p>
	</div>
	<Switch {id} {checked} {disabled} {onCheckedChange} aria-label={ariaLabel ?? label} />
</div>
