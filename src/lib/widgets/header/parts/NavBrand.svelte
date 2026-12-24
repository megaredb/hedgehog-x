<script lang="ts">
	import { strings } from '$lib/shared/constants';

	let {
		href,
		compact = false,
		variant = 'sidebar',
		onLinkClick
	}: {
		href: string;
		compact?: boolean;
		variant?: 'sidebar' | 'mobile';
		onLinkClick?: () => void;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#if variant === 'mobile'}
	<a
		{href}
		onclick={onLinkClick}
		class="flex items-center gap-2 select-none max-sm:-my-1.5 max-sm:min-h-11 max-sm:py-1.5"
	>
		<div
			class="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary/10 shadow-sm"
		>
			<img alt="" src="/logo.webp" class="h-6.5 w-6.5 rounded-full object-cover" />
		</div>
		<span
			class="text-md bg-linear-to-r from-foreground to-foreground/80 bg-clip-text font-extrabold tracking-tight text-transparent"
		>
			{strings.common.appName}
		</span>
	</a>
{:else}
	<div
		class="mb-4 flex shrink-0 items-center select-none {compact
			? 'justify-center'
			: 'gap-2 px-1.5'}"
	>
		<a
			{href}
			onclick={onLinkClick}
			class="flex min-w-0 items-center gap-3"
			aria-label={strings.common.appName}
			title={strings.common.appName}
		>
			<div
				class="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary/10 shadow-sm"
			>
				<img alt="" src="/logo.webp" class="h-7 w-7 rounded-full object-cover" />
			</div>
			{#if !compact}
				<span
					class="truncate bg-linear-to-r from-foreground to-foreground/80 bg-clip-text text-lg font-extrabold tracking-tight text-transparent"
				>
					{strings.common.appName}
				</span>
			{/if}
		</a>
	</div>
{/if}
