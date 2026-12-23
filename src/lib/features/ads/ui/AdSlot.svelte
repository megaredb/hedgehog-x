<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { selectCustomBanner, shouldShowAdPlacement } from '$lib/entities/ad';
	import type { AdPlacementId, AdSettings } from '$lib/entities/ad';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { trackEvent } from '$lib/features/client/analytics';
	import { Crown, ExternalLink } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		placement: AdPlacementId;
		class?: string;
	}

	let { placement, class: className = '' }: Props = $props();

	// Ticks once a minute so schedules and weighted rotation stay fresh without a reload.
	let now = $state(new Date());

	const settings = $derived((page.data.ads as AdSettings | undefined) ?? null);
	const visible = $derived(
		shouldShowAdPlacement(
			settings,
			placement,
			{
				subscriptionActive: Boolean(page.data.subscriptionActive),
				isAdmin: Boolean(page.data.isAdmin)
			},
			now
		)
	);
	const slotConfig = $derived(settings?.placements[placement] ?? null);
	const seed = $derived(
		Math.floor(now.getTime() / 60_000) +
			placement.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
	);
	const customBanner = $derived(
		settings && slotConfig?.provider === 'custom'
			? selectCustomBanner(settings.banners, placement, seed)
			: null
	);

	const rtbContainerId = $derived(
		slotConfig?.yandexBlockId ? `yandex_rtb_${slotConfig.yandexBlockId}_${placement}` : ''
	);

	onMount(() => {
		const timer = setInterval(() => {
			now = new Date();
		}, 30_000);
		return () => clearInterval(timer);
	});

	onMount(() => {
		if (
			!visible ||
			!slotConfig ||
			slotConfig.provider !== 'yandex_rtb' ||
			!slotConfig.yandexBlockId
		) {
			return;
		}
		const win = window as unknown as {
			yaContextCb?: Array<() => void>;
			Ya?: { Context?: { AdvManager?: { render: (cfg: Record<string, unknown>) => void } } };
		};
		win.yaContextCb = win.yaContextCb || [];
		const blockId = slotConfig.yandexBlockId;
		const renderTo = rtbContainerId;
		win.yaContextCb.push(() => {
			win.Ya?.Context?.AdvManager?.render({ blockId, renderTo });
		});

		if (!document.querySelector('script[data-yandex-rtb]')) {
			const script = document.createElement('script');
			script.src = 'https://yandex.ru/ads/system/context.js';
			script.async = true;
			script.dataset.yandexRtb = '1';
			document.head.appendChild(script);
		}
	});

	function handleBannerClick(bannerId: string) {
		trackEvent('ad_click', { placement, provider: 'custom', bannerId });
	}
</script>

{#if visible && slotConfig}
	<aside
		aria-label={strings.ads.ariaLabel}
		class="w-full overflow-hidden rounded-2xl border border-border/50 bg-card/60 {className}"
		style="min-height: {slotConfig.heightPx}px;"
	>
		{#if slotConfig.provider === 'custom' && customBanner}
			{@const isExternal =
				customBanner.targetUrl.startsWith('http://') ||
				customBanner.targetUrl.startsWith('https://')}
			<div
				class="relative flex h-full min-h-[inherit] flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
				style={customBanner.accentColor
					? `background: linear-gradient(135deg, ${customBanner.accentColor}1a, transparent 65%);`
					: undefined}
			>
				<div class="flex min-w-0 items-center gap-3.5">
					{#if customBanner.mediaType === 'video' && customBanner.videoUrl}
						<video
							src={resolveMediaUrl(customBanner.videoUrl)}
							class="h-14 w-14 shrink-0 rounded-xl border border-border/50 object-cover shadow-xs sm:h-16 sm:w-16"
							autoplay
							muted
							loop
							playsinline
							preload="metadata"
							aria-label={customBanner.title}
						></video>
					{:else if customBanner.imageUrl}
						<img
							src={resolveMediaUrl(customBanner.imageUrl)}
							alt={customBanner.title}
							loading="lazy"
							class="h-14 w-14 shrink-0 rounded-xl border border-border/50 object-cover shadow-xs sm:h-16 sm:w-16"
						/>
					{/if}
					<div class="min-w-0 space-y-1">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
							>
								{strings.ads.badge}
							</span>
							{#if settings?.hideForSubscribers}
								<a
									href={resolve('/subscription')}
									class="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline"
								>
									<Crown class="h-3 w-3 text-amber-500" />
									{strings.ads.hideWithSub}
								</a>
							{/if}
						</div>
						<p class="truncate text-sm font-bold text-foreground sm:text-base">
							{customBanner.title}
						</p>
						{#if customBanner.description}
							<p class="line-clamp-2 text-xs text-muted-foreground">
								{customBanner.description}
							</p>
						{/if}
					</div>
				</div>

				{#if customBanner.targetUrl}
					<a
						href={customBanner.targetUrl}
						target={isExternal ? '_blank' : undefined}
						rel={isExternal ? 'noopener noreferrer sponsored' : undefined}
						onclick={() => handleBannerClick(customBanner.id)}
						class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition hover:opacity-90 sm:self-center"
					>
						<span>{customBanner.ctaLabel || strings.ads.moreCtaFallback}</span>
						{#if isExternal}
							<ExternalLink class="h-3.5 w-3.5" />
						{/if}
					</a>
				{/if}
			</div>
		{:else if slotConfig.provider === 'yandex_rtb' && rtbContainerId}
			<div class="p-2">
				<div class="mb-1 flex items-center justify-between px-1 text-[10px] text-muted-foreground">
					<span class="uppercase">{strings.ads.badge}</span>
					{#if settings?.hideForSubscribers}
						<a href={resolve('/subscription')} class="hover:text-primary hover:underline">
							{strings.ads.hideWithSub}
						</a>
					{/if}
				</div>
				<div
					id={rtbContainerId}
					style="min-height: {Math.max(50, slotConfig.heightPx - 28)}px;"
				></div>
			</div>
		{:else if slotConfig.provider === 'external_iframe' && slotConfig.iframeUrl}
			<div class="flex flex-col">
				<div
					class="flex items-center justify-between border-b border-border/40 px-3 py-1 text-[10px] text-muted-foreground"
				>
					<span class="uppercase">{strings.ads.badge}</span>
					{#if settings?.hideForSubscribers}
						<a href={resolve('/subscription')} class="hover:text-primary hover:underline">
							{strings.ads.hideWithSub}
						</a>
					{/if}
				</div>
				<iframe
					src={slotConfig.iframeUrl}
					title={strings.ads.adBlockTitle}
					loading="lazy"
					sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
					referrerpolicy="no-referrer-when-downgrade"
					class="w-full border-0"
					style="height: {slotConfig.heightPx}px;"
				></iframe>
			</div>
		{/if}
	</aside>
{/if}
