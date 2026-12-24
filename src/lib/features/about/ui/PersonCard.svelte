<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import type { SiteSocialLink } from '$lib/shared/types';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { ABOUT_CARD_CLASS, AboutCardGlow, PersonLinks } from './person-parts';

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
</script>

<div class="{ABOUT_CARD_CLASS} p-6">
	{#if isDeveloper}
		<AboutCardGlow />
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
			<PersonLinks {links} prominent={isDeveloper} />
		</div>
	</div>
</div>
