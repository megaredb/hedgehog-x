<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { Crown, ExternalLink } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { CustomAdBanner } from '$lib/entities/ad';
	import { strings } from '$lib/shared/constants';
	import { adBannerAccentBackground, isExternalAdTarget } from './adSlot';
	import AdBannerMedia from './AdBannerMedia.svelte';

	interface Props {
		banner: CustomAdBanner;
		hideForSubscribers?: boolean;
		onBannerClick?: (bannerId: string) => void;
	}

	let { banner, hideForSubscribers = false, onBannerClick }: Props = $props();

	const isExternal = $derived(isExternalAdTarget(banner.targetUrl));
	const accentBackground = $derived(adBannerAccentBackground(banner.accentColor));
</script>

<div
	class="relative flex h-full min-h-[inherit] flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
	style={accentBackground}
>
	<div class="flex min-w-0 items-center gap-3.5">
		<AdBannerMedia {banner} />
		<div class="min-w-0 space-y-1">
			<div class="flex flex-wrap items-center gap-2">
				<span
					class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
				>
					{strings.ads.badge}
				</span>
				{#if hideForSubscribers}
					<a
						href={resolve('/subscription')}
						class="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline"
					>
						<Crown class="h-3 w-3 text-warning-500" />
						{strings.ads.hideWithSub}
					</a>
				{/if}
			</div>
			<p class="truncate text-sm font-bold text-foreground sm:text-base">
				{banner.title}
			</p>
			{#if banner.description}
				<p class="line-clamp-2 text-xs text-muted-foreground">
					{banner.description}
				</p>
			{/if}
		</div>
	</div>

	{#if banner.targetUrl}
		<a
			href={banner.targetUrl}
			target={isExternal ? '_blank' : undefined}
			rel={isExternal ? 'noopener noreferrer sponsored' : undefined}
			onclick={() => onBannerClick?.(banner.id)}
			class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition hover:opacity-90 sm:self-center"
		>
			<span>{banner.ctaLabel || strings.ads.moreCtaFallback}</span>
			{#if isExternal}
				<ExternalLink class="h-3.5 w-3.5" />
			{/if}
		</a>
	{/if}
</div>
