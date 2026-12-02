<script lang="ts">
	import { Crown, ExternalLink } from '@lucide/svelte';
	import type { CustomAdBanner } from '$lib/ads/types';
	import { resolveMediaUrl } from '$lib/utils/mirror';

	interface Props {
		banner: CustomAdBanner;
		placementLabel?: string;
		height?: number;
	}

	let { banner, placementLabel = 'Все блоки', height = 112 }: Props = $props();

	const isExternal = $derived(
		banner.targetUrl.startsWith('http://') || banner.targetUrl.startsWith('https://')
	);
</script>

<div class="space-y-2">
	<div
		class="w-full overflow-hidden rounded-2xl border border-border/50 bg-card/60"
		style="min-height: {height}px;"
	>
		<div
			class="flex h-full flex-col gap-3 p-4"
			style={banner.accentColor
				? `background: linear-gradient(135deg, ${banner.accentColor}1a, transparent 65%);`
				: undefined}
		>
			<div class="flex min-w-0 items-center gap-3.5">
				{#if banner.mediaType === 'video' && banner.videoUrl}
					<video
						src={resolveMediaUrl(banner.videoUrl)}
						class="h-14 w-14 shrink-0 rounded-xl border border-border/50 object-cover shadow-xs sm:h-16 sm:w-16"
						autoplay
						muted
						loop
						playsinline
						preload="metadata"
					></video>
				{:else if banner.imageUrl}
					<img
						src={resolveMediaUrl(banner.imageUrl)}
						alt={banner.title}
						class="h-14 w-14 shrink-0 rounded-xl border border-border/50 object-cover shadow-xs sm:h-16 sm:w-16"
					/>
				{/if}
				<div class="min-w-0 space-y-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>
							Реклама
						</span>
						<span class="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
							<Crown class="h-3 w-3 text-amber-500" />
							Убрать с подпиской
						</span>
					</div>
					<p class="truncate text-sm font-bold text-foreground sm:text-base">
						{banner.title || 'Заголовок баннера'}
					</p>
					{#if banner.description}
						<p class="line-clamp-2 text-xs text-muted-foreground">
							{banner.description}
						</p>
					{/if}
				</div>
			</div>

			<span
				class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs"
			>
				<span>{banner.ctaLabel || 'Подробнее'}</span>
				{#if isExternal}
					<ExternalLink class="h-3.5 w-3.5" />
				{/if}
			</span>
		</div>
	</div>
	<p class="text-[11px] text-muted-foreground">
		Предпросмотр · {placementLabel} · высота {height} px
	</p>
</div>
