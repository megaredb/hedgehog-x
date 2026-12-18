<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
</script>

<svelte:head>
	<title>{pageTitle(strings.privacy.title)}</title>
	<meta name="description" content={strings.privacy.metaDescription} />
</svelte:head>

<div class="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{strings.privacy.title}</h1>
	<p class="mt-3 text-sm text-muted-foreground">{strings.privacy.updatedAt}</p>

	<section class="mt-8 space-y-3 text-sm leading-relaxed">
		<h2 class="text-xl font-bold">{strings.privacy.collectedHeading}</h2>
		<p>{strings.privacy.collectedOAuth}</p>
		<p>{strings.privacy.collectedLocal}</p>

		<h2 class="text-xl font-bold">{strings.privacy.transferHeading}</h2>
		<p>{strings.privacy.transferBody}</p>

		<h2 class="text-xl font-bold">{strings.privacy.retentionHeading}</h2>
		<p>{strings.privacy.retentionBody}</p>

		<h2 class="text-xl font-bold">{strings.privacy.contactsHeading}</h2>
		<p>
			{strings.privacy.contactsPrefix}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a class="underline" href={strings.privacy.contactsTelegram} rel="noreferrer" target="_blank"
				>{strings.privacy.contactsTelegram}</a
			>.
		</p>
	</section>
</div>
