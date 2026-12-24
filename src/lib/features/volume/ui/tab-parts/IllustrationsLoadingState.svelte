<script lang="ts">
	import { Skeleton } from '$lib/shared/ui/skeleton';
</script>

<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
	{#each Array.from({ length: 6 }, (_, k) => k) as idx (idx)}
		<div class="space-y-2">
			<Skeleton class="aspect-3/4 w-full rounded-2xl" />
			<Skeleton class="mx-auto h-4 w-3/4" />
		</div>
	{/each}
</div>
