<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { ExternalLink } from '@lucide/svelte';
	import { SocialIcon } from '$lib/shared/ui/common';
	import type { SiteLink } from '$lib/shared/types';

	let { link }: { link: SiteLink } = $props();
</script>

<a
	href={link.url}
	target="_blank"
	rel="noopener noreferrer"
	class="group relative flex flex-col justify-between rounded-2xl border border-border/60 bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
>
	<div class="mb-3 flex items-start justify-between gap-3">
		<div
			class="flex h-11 w-11 items-center justify-center rounded-xl border border-border/60 bg-background shadow-sm"
		>
			<SocialIcon type={link.icon} size={22} />
		</div>
		<ExternalLink
			class="h-4 w-4 text-muted-foreground transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
		/>
	</div>
	<div>
		<h3 class="text-base font-semibold text-foreground transition-colors group-hover:text-primary">
			{link.title}
		</h3>
		<p class="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
			{link.description}
		</p>
	</div>
</a>
