<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { AD_PLACEMENT_META, type AdPlacementConfig, type AdPlacementId } from '$lib/entities/ad';
	import AdScheduleEditor from '$lib/features/admin/ui/ads/AdScheduleEditor.svelte';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { SettingSelect } from '$lib/shared/ui/select-field';
	import { Switch } from '$lib/shared/ui/switch';

	let {
		placementId,
		slot = $bindable<AdPlacementConfig>()
	}: { placementId: AdPlacementId; slot: AdPlacementConfig } = $props();

	const meta = $derived(AD_PLACEMENT_META[placementId]);
	let providerField = $state<HTMLDivElement | null>(null);

	const providerOptions = [
		{ value: 'custom', label: adminStrings.siteAdsProviderCustom },
		{ value: 'yandex_rtb', label: adminStrings.siteAdsProviderYandex },
		{ value: 'external_iframe', label: adminStrings.siteAdsProviderIframe }
	];

	function updateProvider(value: string) {
		if (value !== 'custom' && value !== 'yandex_rtb' && value !== 'external_iframe') return;
		if (value === slot.provider) return;
		slot.provider = value;
		notifyAutosave(providerField);
	}
</script>

<Card class="gap-3 p-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<p class="text-sm font-semibold">{meta.label}</p>
			<p class="text-xs text-muted-foreground">{meta.description}</p>
		</div>
		<label class="flex items-center gap-2 text-xs text-muted-foreground">
			{adminStrings.siteAdsSlotActive}
			<Switch
				bind:checked={slot.enabled}
				aria-label={`${adminStrings.siteAdsSlotAriaPrefix}${meta.label}`}
			/>
		</label>
	</div>

	<div class="grid gap-3 sm:grid-cols-3">
		<div class="space-y-1" bind:this={providerField}>
			<Label for="ad-provider-{placementId}" class="text-xs">
				{adminStrings.siteAdsProviderLabel}
			</Label>
			<SettingSelect
				width="full"
				id="ad-provider-{placementId}"
				value={slot.provider}
				options={providerOptions}
				onValueChange={updateProvider}
			/>
		</div>
		<div class="space-y-1">
			<Label for="ad-height-{placementId}" class="text-xs">
				{adminStrings.siteAdsBlockHeightLabel}
			</Label>
			<Input
				id="ad-height-{placementId}"
				type="number"
				min={60}
				max={420}
				bind:value={slot.heightPx}
				class="font-mono text-xs"
			/>
		</div>
		{#if slot.provider === 'yandex_rtb'}
			<div class="space-y-1">
				<Label for="ad-yandex-{placementId}" class="text-xs">
					{adminStrings.siteAdsRtbBlockIdLabel}
				</Label>
				<Input
					id="ad-yandex-{placementId}"
					bind:value={slot.yandexBlockId}
					placeholder="R-A-123456-1"
					maxlength={64}
					class="font-mono text-xs"
				/>
			</div>
		{:else if slot.provider === 'external_iframe'}
			<div class="space-y-1">
				<Label for="ad-iframe-{placementId}" class="text-xs">
					{adminStrings.siteAdsIframeUrlLabel}
				</Label>
				<Input
					id="ad-iframe-{placementId}"
					bind:value={slot.iframeUrl}
					placeholder="https://partner.example.com/banner"
					maxlength={1024}
					class="text-xs"
				/>
			</div>
		{:else}
			<div class="flex items-end pb-2 text-xs text-muted-foreground">
				{adminStrings.siteAdsCustomBannersHint}
			</div>
		{/if}
	</div>

	<AdScheduleEditor bind:schedule={slot.schedule} label={adminStrings.siteAdsBlockScheduleLabel} />
</Card>
