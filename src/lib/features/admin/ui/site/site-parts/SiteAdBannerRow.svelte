<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Image as ImageIcon, Trash2 } from '@lucide/svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { AD_PLACEMENT_META, type CustomAdBanner } from '$lib/entities/ad';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Switch } from '$lib/shared/ui/switch';

	let {
		banner = $bindable<CustomAdBanner>(),
		selected = false,
		onSelect,
		onRemove
	}: {
		banner: CustomAdBanner;
		selected?: boolean;
		onSelect: () => void;
		onRemove: () => void;
	} = $props();
</script>

<Card
	class="flex-row flex-wrap items-center gap-3 p-3 {selected
		? 'border-primary/60 ring-1 ring-primary/30'
		: ''}"
>
	<div
		class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40"
	>
		{#if banner.mediaType === 'video' && banner.videoUrl}
			<video
				src={resolveMediaUrl(banner.videoUrl)}
				class="h-full w-full object-cover"
				autoplay
				muted
				loop
				playsinline
				preload="metadata"
			></video>
		{:else if banner.imageUrl}
			<img src={resolveMediaUrl(banner.imageUrl)} alt="" class="h-full w-full object-cover" />
		{:else}
			<ImageIcon class="h-5 w-5 text-muted-foreground" />
		{/if}
	</div>
	<div class="min-w-0 flex-1">
		<p class="truncate text-sm font-semibold">
			{banner.title || adminStrings.siteAdsUntitledBanner}
		</p>
		<p class="truncate text-xs text-muted-foreground">
			{banner.placement === 'all'
				? adminStrings.siteAdsAllBlocks
				: AD_PLACEMENT_META[banner.placement].label}
			{adminStrings.siteAdsWeightPrefix}{banner.weight}
		</p>
	</div>
	<div class="flex items-center gap-2">
		<label class="flex items-center gap-2 text-xs text-muted-foreground">
			{adminStrings.siteAdsBannerEnabled}
			<Switch bind:checked={banner.enabled} aria-label={adminStrings.siteAdsEnableBannerAria} />
		</label>
		<Button type="button" size="sm" variant={selected ? 'default' : 'outline'} onclick={onSelect}>
			{strings.common.edit}
		</Button>
		<Button
			type="button"
			variant="ghost"
			size="icon"
			class="h-8 w-8 text-muted-foreground hover:text-destructive"
			onclick={onRemove}
			aria-label={adminStrings.siteAdsDeleteBannerAria}
		>
			<Trash2 class="h-4 w-4" />
		</Button>
	</div>
</Card>
