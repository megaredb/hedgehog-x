<script lang="ts">
	let { count = 3 }: { count?: number } = $props();
</script>

<div class="space-y-4">
	{#each Array.from({ length: count }, (_, k) => k) as idx (idx)}
		<div class="h-28 w-full animate-pulse rounded-2xl bg-muted/40"></div>
	{/each}
</div>
