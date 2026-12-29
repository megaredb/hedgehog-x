<script lang="ts">
	import { Award } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import AboutSectionHeading from './AboutSectionHeading.svelte';
	import { ABOUT_CARD_CLASS, AboutCardGlow } from '../person-parts';

	let {
		name,
		logoUrl,
		content
	}: { name: string | undefined; logoUrl: string | undefined; content: string } = $props();
</script>

<section class="space-y-6">
	<AboutSectionHeading icon={Award} heading={strings.about.contentAuthorHeading} />

	<div class="{ABOUT_CARD_CLASS} p-6 md:p-8">
		<AboutCardGlow />

		<div
			class="relative z-10 flex flex-col items-center gap-6 text-center md:flex-row md:items-start md:text-left"
		>
			<div
				class="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary/80 shadow-inner transition-transform duration-300 group-hover:scale-105"
			>
				<img src={logoUrl} alt={name} class="h-16 w-16 rounded-xl object-cover" />
			</div>
			<div class="flex-1 space-y-3">
				<h3 class="text-2xl font-extrabold tracking-tight text-foreground">
					{name}
				</h3>
				<p class="text-sm leading-relaxed text-muted-foreground md:text-base">
					{content}
				</p>
			</div>
		</div>
	</div>
</section>
