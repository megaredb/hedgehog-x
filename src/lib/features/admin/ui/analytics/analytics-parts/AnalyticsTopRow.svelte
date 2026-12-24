<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';

	let {
		rank,
		title,
		subtitle,
		duration
	}: { rank: number; title: string; subtitle: string; duration: string } = $props();
</script>

<div class="flex items-center justify-between rounded-lg border border-border/40 bg-card/40 p-3">
	<div class="flex items-center gap-3">
		<span
			class="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-xs font-semibold"
		>
			{rank}
		</span>
		<div>
			<p class="text-sm leading-none font-medium">{title}</p>
			<p class="mt-1 text-xs text-muted-foreground">{subtitle}</p>
		</div>
	</div>
	<Badge variant="secondary" class="font-mono text-xs">
		{duration}
	</Badge>
</div>
