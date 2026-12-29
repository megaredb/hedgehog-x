<script lang="ts">
	let { title, intro, content }: { title: string; intro: string; content?: string | null } =
		$props();
</script>

<header class="mb-8 max-w-2xl text-center sm:text-left">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
	<p class="mt-2 text-sm text-muted-foreground sm:text-base" data-guide="support-intro">
		{intro}
	</p>
	{#if content}
		<p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
			{content}
		</p>
	{/if}
</header>
