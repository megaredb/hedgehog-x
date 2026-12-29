<script lang="ts">
	let { total, defaultFolder }: { total: number; defaultFolder: string } = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
	<span>Найдено файлов: <strong class="text-foreground">{total}</strong></span>
	{#if defaultFolder}
		<span
			>Контекст загрузки: <code class="rounded bg-muted px-1 py-0.5 text-[11px]"
				>{defaultFolder}/</code
			></span
		>
	{/if}
</div>
