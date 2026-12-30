<script lang="ts">
	import { ShieldCheck } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	let {
		href,
		active = false,
		compact = false,
		onLinkClick
	}: {
		href: string;
		active?: boolean;
		compact?: boolean;
		onLinkClick: () => void;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

<div class="mt-2 shrink-0 border-t border-border/40 pt-2">
	<a
		{href}
		data-guide="nav-admin"
		onclick={onLinkClick}
		title={compact ? strings.nav.adminPanel : undefined}
		aria-label={strings.nav.adminPanel}
		class="flex items-center rounded-lg border border-primary/15 bg-primary/5 text-sm font-medium transition hover:bg-primary/10 hover:text-foreground max-sm:min-h-11 {compact
			? 'mx-auto h-10 w-10 justify-center'
			: 'gap-3 px-3 py-2'} {active
			? 'border-primary/40 bg-primary/10 font-semibold text-foreground'
			: 'text-muted-foreground'}"
	>
		<ShieldCheck class="h-4.5 w-4.5 shrink-0" />
		{#if !compact}
			<span class="truncate">{strings.nav.adminPanel}</span>
		{/if}
	</a>
</div>
