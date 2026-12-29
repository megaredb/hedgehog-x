<script lang="ts">
	import { enhance } from '$app/forms';
	import { Megaphone, Plus } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { dirtyForm, notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { AD_PLACEMENT_IDS, type AdSettings } from '$lib/entities/ad';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader } from '$lib/shared/ui/card';
	import { Switch } from '$lib/shared/ui/switch';
	import SiteAdBannerPanel from './SiteAdBannerPanel.svelte';
	import SiteAdBannerRow from './SiteAdBannerRow.svelte';
	import SiteAdPlacementEditor from './SiteAdPlacementEditor.svelte';
	import { createSiteAdBanner, newSiteAdBannerId } from './site-page';

	let {
		settings = $bindable<AdSettings>(),
		dirty = $bindable(false),
		pending = $bindable(false),
		saved = $bindable(false),
		onCancel,
		onSaved
	}: {
		settings: AdSettings;
		dirty?: boolean;
		pending?: boolean;
		saved?: boolean;
		onCancel: () => void;
		onSaved: () => void;
	} = $props();

	let selectedBannerId = $state<string | null>(null);
	let pickerOpen = $state(false);
	let pickerType = $state<'image' | 'video' | 'audio'>('image');
	let pickerBannerId = $state<string | null>(null);
	let adFormEl = $state<HTMLFormElement | null>(null);

	const selectedBanner = $derived(
		settings.banners.find((banner) => banner.id === selectedBannerId) ?? settings.banners[0] ?? null
	);

	function addAdBanner() {
		const id = newSiteAdBannerId();
		settings.banners = [...settings.banners, createSiteAdBanner(id)];
		selectedBannerId = id;
		notifyAutosave(adFormEl);
	}

	function removeAdBanner(id: string) {
		settings.banners = settings.banners.filter((banner) => banner.id !== id);
		if (selectedBannerId === id) selectedBannerId = null;
		notifyAutosave(adFormEl);
	}

	function openMediaPicker(bannerId: string, type: 'image' | 'video') {
		pickerBannerId = bannerId;
		pickerType = type;
		pickerOpen = true;
	}

	function handleMediaSelect(file: MediaLibraryFile) {
		const banner = settings.banners.find((item) => item.id === pickerBannerId);
		if (!banner) return;
		if (pickerType === 'video') {
			banner.videoUrl = file.url;
			banner.mediaType = 'video';
		} else {
			banner.imageUrl = file.url;
			banner.mediaType = 'image';
		}
		notifyAutosave(adFormEl);
	}
</script>

<form
	bind:this={adFormEl}
	method="POST"
	action="?/saveAdSettings"
	use:enhance={() => {
		pending = true;
		return async ({ update, result }) => {
			await preserveScroll(() => update({ reset: false, invalidateAll: false }));
			pending = false;
			if (result.type === 'success') {
				dirty = false;
				saved = true;
				onSaved();
			}
		};
	}}
	use:dirtyForm={{
		onDirtyChange: (v) => {
			dirty = v;
			if (v) saved = false;
		}
	}}
	class="space-y-6"
>
	<input type="hidden" name="ads" value={JSON.stringify(settings)} />
	<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
		<div class="space-y-6">
			<Card class="border-border/60">
				<CardHeader class="pb-3">
					<h2 class="flex items-center gap-2 text-base leading-normal font-medium">
						<Megaphone class="h-4 w-4 text-primary" />
						{adminStrings.siteAdsModuleTitle}
					</h2>
					<CardDescription class="mt-1 text-xs">
						{adminStrings.siteAdsModuleDesc}
					</CardDescription>
				</CardHeader>
				<CardContent class="space-y-3">
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{adminStrings.siteAdsEnableLabel}</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.siteAdsEnableDesc}
							</p>
						</div>
						<Switch
							bind:checked={settings.adsEnabled}
							aria-label={adminStrings.siteAdsEnableLabel}
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{adminStrings.siteAdsHideForSubsLabel}</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.siteAdsHideForSubsDesc}
							</p>
						</div>
						<Switch
							bind:checked={settings.hideForSubscribers}
							aria-label={adminStrings.siteAdsHideForSubsLabel}
						/>
					</div>
				</CardContent>
			</Card>

			<Card class="border-border/60">
				<CardHeader class="pb-3">
					<h2 class="text-base leading-normal font-medium">
						{adminStrings.siteAdsBlocksTitle}
					</h2>
					<CardDescription class="mt-1 text-xs">
						{adminStrings.siteAdsBlocksDesc}
					</CardDescription>
				</CardHeader>
				<CardContent class="space-y-3">
					{#each AD_PLACEMENT_IDS as placementId (placementId)}
						<SiteAdPlacementEditor {placementId} bind:slot={settings.placements[placementId]} />
					{/each}
				</CardContent>
			</Card>

			<Card class="border-border/60">
				<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
					<div>
						<h2 class="text-base leading-normal font-medium">
							{adminStrings.siteAdsCustomBannersTitle} ({settings.banners.length})
						</h2>
						<CardDescription class="mt-1 text-xs">
							{adminStrings.siteAdsCustomBannersDesc}
						</CardDescription>
					</div>
					<Button type="button" size="sm" variant="outline" class="gap-1.5" onclick={addAdBanner}>
						<Plus class="h-4 w-4" />
						{adminStrings.siteAdsAddBannerBtn}
					</Button>
				</CardHeader>
				<CardContent class="space-y-3">
					{#if settings.banners.length === 0}
						<p
							class="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground"
						>
							{adminStrings.siteAdsNoBanners}
						</p>
					{:else}
						{#each settings.banners as banner, index (banner.id)}
							<SiteAdBannerRow
								bind:banner={settings.banners[index]}
								selected={selectedBanner?.id === banner.id}
								onSelect={() => (selectedBannerId = banner.id)}
								onRemove={() => removeAdBanner(banner.id)}
							/>
						{/each}
					{/if}
				</CardContent>
			</Card>
		</div>

		<SiteAdBannerPanel
			bind:settings
			bind:selectedBannerId
			onPickMedia={(type) => {
				if (selectedBanner) openMediaPicker(selectedBanner.id, type);
			}}
		/>
	</div>

	<R2FilePicker bind:open={pickerOpen} type={pickerType} onSelect={handleMediaSelect} />
	<AdminFormSaveBar {dirty} {pending} justSaved={saved} sticky hideWhenClean {onCancel} />
</form>
