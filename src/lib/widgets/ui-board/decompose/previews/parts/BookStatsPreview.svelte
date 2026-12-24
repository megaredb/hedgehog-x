<script lang="ts">
	import { Clock, Headphones, Heart } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
</script>

<div class="flex flex-wrap gap-1.5">
	<Badge variant="secondary" class="gap-1"><Headphones class="size-3" /> 12 глав</Badge>
	<Badge variant="secondary" class="gap-1"><Clock class="size-3" /> 4 ч 20 мин</Badge>
	<Badge variant="secondary" class="gap-1"><Heart class="size-3" /> 1,2 тыс.</Badge>
</div>
