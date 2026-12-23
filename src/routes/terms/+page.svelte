<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
</script>

<svelte:head>
	<title>{pageTitle(strings.terms.title)}</title>
	<meta name="description" content={strings.terms.metaDescription} />
</svelte:head>

<div class="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{strings.terms.title}</h1>
	<p class="mt-3 text-sm text-muted-foreground">{strings.terms.updatedAt}</p>

	<section class="mt-8 space-y-3 text-sm leading-relaxed">
		<h2 class="text-xl font-bold">{strings.terms.accountHeading}</h2>
		<p>{strings.terms.accountBody}</p>
		<h2 class="text-xl font-bold">{strings.terms.contentHeading}</h2>
		<p>{strings.terms.contentBody}</p>
		<h2 class="text-xl font-bold">{strings.terms.subscriptionHeading}</h2>
		<p>{strings.terms.subscriptionBody}</p>
		<h2 class="text-xl font-bold">{strings.terms.liabilityHeading}</h2>
		<p>{strings.terms.liabilityBody}</p>
	</section>
</div>
