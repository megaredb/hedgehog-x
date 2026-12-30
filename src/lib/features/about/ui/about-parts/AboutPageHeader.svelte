<script lang="ts">
	let { title, intro }: { title: string; intro: string } = $props();
</script>

<header class="mx-auto max-w-2xl space-y-4 text-center" data-guide="about-intro">
	<h1
		class="bg-linear-to-r from-foreground to-foreground/75 bg-clip-text text-4xl font-extrabold tracking-tight text-balance text-transparent md:text-5xl"
	>
		{title}
	</h1>
	<p class="text-md leading-relaxed text-balance text-muted-foreground md:text-lg">
		{intro}
	</p>
</header>
