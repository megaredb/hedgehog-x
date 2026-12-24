<script lang="ts">
	let { error }: { error: string } = $props();
</script>

<p
	class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
>
	{error}
</p>
