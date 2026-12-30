<script lang="ts">
	let { title, intro, content = '' }: { title: string; intro: string; content?: string } = $props();
</script>

<header class="text-center sm:text-left" data-guide="community-overview">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
	<p class="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
		{intro}
	</p>
	{#if content}
		<p class="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
			{content}
		</p>
	{/if}
</header>
