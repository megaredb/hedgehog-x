<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import type { SiteSocialLink } from '$lib/types/site';
	import UserAvatar from '$lib/components/common/UserAvatar.svelte';
	import SocialIcon from '$lib/components/common/SocialIcon.svelte';

	interface Props {
		variant: 'translators' | 'developers' | 'credits';
		name: string;
		role?: string | null;
		description?: string | null;
		links?: SiteSocialLink[];
		avatar?: { src?: string | null; premium?: boolean } | null;
	}

	let { variant, name, role, description, links = [], avatar = null }: Props = $props();

	const isDeveloper = $derived(variant === 'developers');
	const enabledLinks = $derived(links.filter((link) => link.enabled !== false));
</script>

<div
	class="group relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-md"
>
	{#if isDeveloper}
		<div
			class="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-primary/5 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
		></div>
	{/if}
	<div class="relative z-10 flex items-start gap-4">
		<UserAvatar
			src={avatar?.src}
			{name}
			premium={avatar?.premium ?? false}
			size={isDeveloper ? 64 : 56}
			decorative
			class={isDeveloper ? 'transition-transform duration-300 group-hover:scale-105' : ''}
		/>
		<div class="min-w-0 flex-1 {isDeveloper ? 'space-y-3' : 'space-y-2'}">
			<div>
				<h3 class="truncate text-lg font-extrabold text-foreground">{name}</h3>
				{#if isDeveloper || role}
					<p class="text-xs font-medium text-muted-foreground">{role}</p>
				{/if}
			</div>
			{#if isDeveloper || description}
				<p class="text-sm leading-relaxed text-muted-foreground">
					{description}
				</p>
			{/if}
			{#if enabledLinks.length > 0}
				<div class="flex flex-wrap items-center gap-2 {isDeveloper ? 'pt-2' : ''}">
					{#each enabledLinks as link, linkIndex (`${link.type}-${link.url}-${linkIndex}`)}
						<a
							href={link.url}
							target="_blank"
							rel="noopener noreferrer"
							title={link.type}
							class="flex {isDeveloper
								? 'h-9 w-9'
								: 'h-8 w-8'} items-center justify-center rounded-lg border border-border/60 bg-background transition hover:-translate-y-0.5 hover:bg-muted"
						>
							<SocialIcon type={link.type} size={isDeveloper ? 18 : 16} />
						</a>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
