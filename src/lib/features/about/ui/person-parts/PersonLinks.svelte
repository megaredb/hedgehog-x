<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { SocialIcon } from '$lib/shared/ui/common';
	import type { SiteSocialLink } from '$lib/shared/types';
	import { enabledSocialLinks } from './personCard';

	let { links = [], prominent = false }: { links?: SiteSocialLink[]; prominent?: boolean } =
		$props();

	const visibleLinks = $derived(enabledSocialLinks(links));
</script>

{#if visibleLinks.length > 0}
	<div class="flex flex-wrap items-center gap-2 {prominent ? 'pt-2' : ''}">
		{#each visibleLinks as link, linkIndex (link.type + '-' + link.url + '-' + linkIndex)}
			<a
				href={link.url}
				target="_blank"
				rel="noopener noreferrer"
				title={link.type}
				class="flex {prominent
					? 'h-9 w-9'
					: 'h-8 w-8'} items-center justify-center rounded-lg border border-border/60 bg-background transition hover:-translate-y-0.5 hover:bg-muted"
			>
				<SocialIcon type={link.type} size={prominent ? 18 : 16} />
			</a>
		{/each}
	</div>
{/if}
