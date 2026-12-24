<script lang="ts">
	import { Bell } from '@lucide/svelte';

	let {
		href,
		count,
		badgeText,
		ariaLabel
	}: {
		href: string;
		count: number;
		badgeText: string;
		ariaLabel: string;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

<a
	{href}
	data-slot="notification-bell"
	aria-label={ariaLabel}
	class="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground max-sm:size-11"
>
	<Bell class="h-5 w-5" />
	{#if count > 0}
		<span
			class="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground"
			>{badgeText}</span
		>
	{/if}
</a>
