<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';

	let {
		label,
		count,
		active = false,
		disabled = false,
		onclick
	}: {
		label: string;
		count: number;
		active?: boolean;
		disabled?: boolean;
		onclick?: (event: MouseEvent) => void;
	} = $props();
</script>

<Button
	type="button"
	size="sm"
	variant={active ? 'default' : 'outline'}
	class="rounded-full"
	{disabled}
	aria-pressed={active}
	{onclick}
>
	<span>{label}</span>
	<Badge
		variant="secondary"
		class="h-4 rounded-full border-transparent px-1.5 font-mono text-[10px] {active
			? 'bg-primary-foreground/20 text-primary-foreground'
			: 'bg-muted text-muted-foreground'}"
	>
		{count}
	</Badge>
</Button>
