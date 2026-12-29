<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { UserAvatar } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';

	interface Props {
		name: string;
		image?: string | null;
		premium?: boolean;
		/** When set, the badge links to the public donors page. */
		href?: string | null;
	}

	let { name, image, premium = false, href }: Props = $props();

	const shell =
		'inline-flex items-center gap-2 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-xs text-muted-foreground';
</script>

{#snippet content()}
	<UserAvatar src={image} {name} {premium} size={16} decorative />
	<span>
		{strings.clipPage.sharedByPrefix}
		<strong class="text-foreground">{name}</strong>
	</span>
{/snippet}

{#if href}
	<a
		{href}
		class="{shell} transition-colors hover:border-primary/40 hover:text-foreground"
		title={strings.clipPage.openInDonorsTitle}
	>
		{@render content()}
	</a>
{:else}
	<div class={shell}>
		{@render content()}
	</div>
{/if}
