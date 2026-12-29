<script lang="ts">
	import { Skeleton } from '$lib/shared/ui/skeleton';
</script>

<ul class="divide-y divide-border/40">
	{#each Array.from({ length: 5 }, (_, k) => k) as idx (idx)}
		<li class="flex items-center justify-between p-4">
			<div class="flex flex-1 items-center gap-4">
				<Skeleton class="h-9 w-9 shrink-0 rounded-full" />
				<div class="flex-1 space-y-2">
					<Skeleton class="h-4 w-3/4 max-w-50" />
					<Skeleton class="h-3 w-1/3 max-w-30" />
				</div>
			</div>
			<Skeleton class="h-8 w-16 shrink-0 rounded-full" />
		</li>
	{/each}
</ul>
