<script lang="ts">
	import { Gauge, SlidersHorizontal } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Separator } from '$lib/shared/ui/separator';
	import { strings } from '$lib/shared/constants';
	import {
		PLAYBACK_RATES,
		SEEK_STEPS,
		formatPlaybackRate,
		type PlaybackRate,
		type SeekStep
	} from '$lib/features/settings/model/settings-helpers';
	import SettingsSectionCard from './SettingsSectionCard.svelte';
	import SettingsToggleRow from './SettingsToggleRow.svelte';

	interface Props {
		active: boolean;
		seekStep: SeekStep;
		playbackRate: PlaybackRate;
		autoAdvance: boolean;
		reduceMotion: boolean;
		wakeLockEnabled: boolean;
		wakeLockSupported: boolean;
		onSeekStepChange: (step: SeekStep) => void;
		onPlaybackRateChange: (rate: PlaybackRate) => void;
		onAutoAdvanceChange: (enabled: boolean) => void;
		onWakeLockChange: (enabled: boolean) => void;
		onReduceMotionChange: (enabled: boolean) => void;
	}

	let {
		active,
		seekStep,
		playbackRate,
		autoAdvance,
		reduceMotion,
		wakeLockEnabled,
		wakeLockSupported,
		onSeekStepChange,
		onPlaybackRateChange,
		onAutoAdvanceChange,
		onWakeLockChange,
		onReduceMotionChange
	}: Props = $props();
</script>

<SettingsSectionCard
	{active}
	title={strings.settings.audioSection}
	description={strings.settings.seekStepDesc}
	icon={SlidersHorizontal}
>
	<!-- Seek Step -->
	<div class="space-y-2.5">
		<div class="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
			<span id="seek-step-label" class="text-sm font-medium">{strings.settings.seekStep}</span>
			<span class="text-xs text-muted-foreground">{strings.settings.seekStepDesc}</span>
		</div>
		<div
			role="group"
			aria-labelledby="seek-step-label"
			class="grid grid-cols-2 gap-2 sm:grid-cols-4"
		>
			{#each SEEK_STEPS as step (step)}
				<Button
					type="button"
					variant={seekStep === step ? 'default' : 'outline'}
					class="h-10 text-sm font-medium transition"
					onclick={() => onSeekStepChange(step)}
				>
					{strings.settings.seekStepSec(step)}
				</Button>
			{/each}
		</div>
	</div>

	<Separator />

	<!-- Default playback rate -->
	<div class="space-y-2.5">
		<div class="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex items-center gap-1.5">
				<Gauge class="size-4 text-muted-foreground" />
				<span class="text-sm font-medium">{strings.settings.playbackRate}</span>
			</div>
			<span class="text-xs text-muted-foreground">{strings.settings.playbackRateDesc}</span>
		</div>
		<div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
			{#each PLAYBACK_RATES as rate (rate)}
				<Button
					type="button"
					variant={playbackRate === rate ? 'default' : 'outline'}
					class="h-10 font-mono text-sm font-medium transition"
					onclick={() => onPlaybackRateChange(rate)}
				>
					{formatPlaybackRate(rate)}
				</Button>
			{/each}
		</div>
	</div>

	<Separator />

	<SettingsToggleRow
		id="auto-advance-toggle"
		label={strings.settings.autoAdvance}
		description={strings.settings.autoAdvanceDesc}
		checked={autoAdvance}
		onCheckedChange={onAutoAdvanceChange}
	/>

	<Separator />

	<SettingsToggleRow
		id="wake-lock-toggle"
		label={strings.settings.wakeLock}
		description={wakeLockSupported
			? strings.settings.wakeLockDesc
			: strings.settings.wakeLockUnsupported}
		checked={wakeLockEnabled}
		disabled={!wakeLockSupported}
		onCheckedChange={onWakeLockChange}
	/>

	<Separator />

	<!-- Reduce motion (WCAG 2.2.2) -->
	<SettingsToggleRow
		id="reduce-motion-toggle"
		label={strings.settings.reduceMotion}
		description={strings.settings.reduceMotionDesc}
		checked={reduceMotion}
		onCheckedChange={onReduceMotionChange}
	/>
</SettingsSectionCard>
