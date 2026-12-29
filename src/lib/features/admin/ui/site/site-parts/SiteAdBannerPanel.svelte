<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { AD_PLACEMENT_IDS, type AdPlacementId, type AdSettings } from '$lib/entities/ad';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import AdBannerEditor from '$lib/features/admin/ui/ads/AdBannerEditor.svelte';
	import { Card, CardContent, CardDescription, CardHeader } from '$lib/shared/ui/card';
	import { Switch } from '$lib/shared/ui/switch';

	let {
		settings = $bindable<AdSettings>(),
		selectedBannerId = $bindable<string | null>(null),
		onPickMedia
	}: {
		settings: AdSettings;
		selectedBannerId: string | null;
		onPickMedia: (type: 'image' | 'video') => void;
	} = $props();

	const selectedBanner = $derived(
		settings.banners.find((banner) => banner.id === selectedBannerId) ?? settings.banners[0] ?? null
	);

	function placementLabel(pid: AdPlacementId): string {
		if (pid === 'catalog_top') return adminStrings.siteAdsPlacementCatalog;
		if (pid === 'book_below_volumes') return adminStrings.siteAdsPlacementBook;
		return adminStrings.siteAdsPlacementVolume;
	}

	function selectPlacement(placement: AdPlacementId | 'all', event: MouseEvent) {
		if (!selectedBanner) return;
		selectedBanner.placement = placement;
		notifyAutosave(event.currentTarget as Element);
	}
</script>

<aside class="space-y-3 xl:sticky xl:top-4 xl:self-start">
	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<h2 class="text-base leading-normal font-medium">
				{adminStrings.siteAdsBannerEditorTitle}
			</h2>
			<CardDescription class="mt-1 text-xs">
				{adminStrings.siteAdsBannerEditorDesc}
			</CardDescription>
		</CardHeader>
		<CardContent>
			{#if selectedBanner}
				<div class="space-y-4">
					<div>
						<p class="mb-1.5 text-xs font-medium">{adminStrings.siteAdsWhereShowLabel}</p>
						<div class="flex flex-wrap gap-1">
							<button
								type="button"
								class="rounded-md border px-2 py-1 text-[11px] {selectedBanner.placement === 'all'
									? 'border-primary bg-primary text-primary-foreground'
									: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
								onclick={(event) => selectPlacement('all', event)}
							>
								{adminStrings.siteAdsPlacementAll}
							</button>
							{#each AD_PLACEMENT_IDS as pid (pid)}
								<button
									type="button"
									class="rounded-md border px-2 py-1 text-[11px] {selectedBanner.placement === pid
										? 'border-primary bg-primary text-primary-foreground'
										: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
									onclick={(event) => selectPlacement(pid, event)}
								>
									{placementLabel(pid)}
								</button>
							{/each}
						</div>
					</div>

					<AdBannerEditor
						banner={selectedBanner}
						height={selectedBanner.placement === 'all'
							? 112
							: settings.placements[selectedBanner.placement].heightPx}
						{onPickMedia}
					/>

					<label class="block space-y-1">
						<span class="flex items-center justify-between text-xs text-muted-foreground">
							{adminStrings.siteAdsRotationWeightLabel}
							<span class="font-mono text-foreground">{selectedBanner.weight}</span>
						</span>
						<input
							type="range"
							min="1"
							max="100"
							bind:value={selectedBanner.weight}
							class="w-full accent-primary"
							aria-label={adminStrings.siteAdsRotationWeightAria}
						/>
					</label>

					<div class="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2">
						<span class="text-xs text-muted-foreground">
							{adminStrings.siteAdsSelectedBannerEnabled}
						</span>
						<Switch
							bind:checked={selectedBanner.enabled}
							aria-label={adminStrings.siteAdsSelectedBannerAria}
						/>
					</div>
				</div>
			{:else}
				<p class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
					{adminStrings.siteAdsSelectBannerHint}
				</p>
			{/if}
		</CardContent>
	</Card>
	<p class="text-[11px] text-muted-foreground">
		{adminStrings.siteAdsSidebarNote}
	</p>
</aside>
