<script lang="ts">
	import { HardDrive, Layers, Trash2 } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Progress } from '$lib/shared/ui/progress';
	import { Separator } from '$lib/shared/ui/separator';
	import { strings } from '$lib/shared/constants';
	import { formatCacheBytes, formatEta, pluralRu } from '$lib/shared/lib/utils';
	import type { StorageEstimateInfo } from '$lib/features/settings/model/settings-helpers';
	import SettingsSectionCard from './SettingsSectionCard.svelte';
	import SettingsToggleRow from './SettingsToggleRow.svelte';
	import {
		offlineWarmActions,
		offlineWarmPercent,
		offlineWarmStatusText,
		type OfflineWarmState
	} from './offlineWarm';

	interface Props {
		active: boolean;
		storageInfo: StorageEstimateInfo;
		isPwaStandalone: boolean;
		forceOfflineEnabled: boolean;
		isForceOfflinePending: boolean;
		onForceOfflineChange: (enabled: boolean) => void | Promise<void>;
		offlineWarmAllowed: boolean;
		isOnline: boolean;
		warm: OfflineWarmState;
		warmLabel: string;
		downloadsCount: number;
		hostname: string;
		onPauseResume: () => void;
		onManualWarm: () => void;
		onClearCache: () => void;
	}

	let {
		active,
		storageInfo,
		isPwaStandalone,
		forceOfflineEnabled,
		isForceOfflinePending,
		onForceOfflineChange,
		offlineWarmAllowed,
		isOnline,
		warm,
		warmLabel,
		downloadsCount,
		hostname,
		onPauseResume,
		onManualWarm,
		onClearCache
	}: Props = $props();

	const warmStatusText = $derived(offlineWarmStatusText(warm, warmLabel));
	const warmPercent = $derived(offlineWarmPercent(warm));
	const warmActions = $derived(offlineWarmActions(warm, isOnline, offlineWarmAllowed));
</script>

<SettingsSectionCard
	{active}
	title={strings.settings.storageSection}
	description={strings.settings.storageUsage}
	icon={HardDrive}
>
	<!-- Storage estimate -->
	<div class="space-y-2">
		<div class="flex items-center justify-between text-sm">
			<span class="font-medium">{strings.settings.storageUsage}</span>
			<span class="font-mono text-xs text-muted-foreground">
				{strings.settings.storageUsedSummary(
					storageInfo.formattedUsage,
					storageInfo.formattedQuota,
					storageInfo.percentage
				)}
			</span>
		</div>
		<Progress
			value={storageInfo.percentage}
			aria-label={strings.settings.storageUsage}
			class="h-2"
		/>
	</div>

	<Separator />

	{#if isPwaStandalone}
		<SettingsToggleRow
			id="force-offline-toggle"
			label={strings.settings.forceOfflineTitle}
			description={strings.settings.forceOfflineDesc}
			checked={forceOfflineEnabled}
			disabled={isForceOfflinePending}
			onCheckedChange={onForceOfflineChange}
		/>

		<Separator />
	{/if}

	<!-- PWA page prefetch progress -->
	<div class="space-y-3" data-guide="pwa-offline">
		<div class="flex items-center justify-between gap-3">
			<div class="space-y-0.5">
				<span class="text-sm font-medium">{strings.settings.pwaWarmTitle}</span>
				<p class="text-xs text-muted-foreground">{warmStatusText}</p>
			</div>
			<Badge variant="secondary" class="shrink-0 font-mono text-xs">
				{warm.completed}/{warm.total}
			</Badge>
		</div>
		<Progress value={warmPercent} aria-label={strings.settings.pwaWarmProgressAria} class="h-2" />
		<div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
			<span>{strings.layout.offlineSavingObjects(warm.completed, warm.total)}</span>
			{#if warm.bytesTotal > 0}
				<span>{formatCacheBytes(warm.bytesDone)} / {formatCacheBytes(warm.bytesTotal)}</span>
				<span>{strings.settings.pwaWarmRemaining(formatEta(warm.etaSeconds))}</span>
			{/if}
		</div>
		<div class="flex flex-wrap items-center gap-2">
			{#if warmActions.showPauseResume}
				<Button type="button" variant="outline" size="sm" onclick={onPauseResume}>
					{warm.paused ? strings.settings.pwaWarmResumeBtn : strings.settings.pwaWarmPauseBtn}
				</Button>
			{/if}
			{#if warmActions.showManualWarm}
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={warmActions.manualWarmDisabled}
					onclick={onManualWarm}
				>
					{warm.status === 'done'
						? strings.settings.pwaWarmRefreshBtn
						: strings.settings.pwaWarmStartBtn}
				</Button>
			{/if}
		</div>
	</div>

	<Separator />

	<!-- Downloaded offline chapters -->
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="space-y-0.5">
			<div class="flex items-center gap-2">
				<Layers class="size-4 text-muted-foreground" />
				<span class="text-sm font-medium">{strings.settings.offlineChaptersTitle}</span>
			</div>
			<p class="text-xs text-muted-foreground">
				{strings.settings.offlineChaptersDesc(hostname)}
			</p>
		</div>
		<Badge variant="secondary" class="w-fit font-mono text-xs">
			{downloadsCount}
			{pluralRu(downloadsCount, ...strings.books.chapterForms)}
		</Badge>
	</div>

	<Separator />

	<!-- Clear Cache Button -->
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="space-y-0.5">
			<span class="text-sm font-medium text-destructive">{strings.settings.clearCacheBtn}</span>
			<p class="text-xs text-muted-foreground">{strings.settings.clearCacheDesc}</p>
		</div>
		<Button type="button" variant="destructive" size="sm" onclick={onClearCache}>
			<Trash2 class="mr-1.5 size-4" />
			{strings.settings.clearCacheBtn}
		</Button>
	</div>
</SettingsSectionCard>
