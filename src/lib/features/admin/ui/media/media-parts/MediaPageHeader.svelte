<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';

	let { hasR2, deleteAllowed }: { hasR2: boolean; deleteAllowed: boolean } = $props();
</script>

<div class="flex flex-wrap items-start justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">Медиатека R2</h1>
		<p class="text-sm text-muted-foreground">
			Коллаж изображений, поиск по тегам и именам, дедупликация по SHA-256 и контроль использований.
		</p>
	</div>
	<div class="flex items-center gap-2">
		<Badge variant={hasR2 ? 'default' : 'secondary'}>
			{hasR2 ? 'Cloudflare R2' : 'Локальный fallback'}
		</Badge>
		{#if !deleteAllowed}
			<Badge variant="outline">R2_ALLOW_DELETE=false</Badge>
		{/if}
	</div>
</div>
