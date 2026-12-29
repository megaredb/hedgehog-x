<script lang="ts">
	import type { BroadcastProgressMarker, BroadcastProgramBar } from '$lib/entities/broadcast';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';
	import BroadcastProgramSeekBar from '$lib/widgets/audio-player/ui/BroadcastProgramSeekBar.svelte';
	import GlobalPlayerLiveProgress from './GlobalPlayerLiveProgress.svelte';
	import type { GlobalPlayerSeekMarker } from './global-player-model';

	interface Props {
		variant: 'overlay' | 'drawer';
		programBar: BroadcastProgramBar | null;
		programTime: number;
		programMarkers: BroadcastProgressMarker[];
		spoilersHidden: boolean;
		isLiveBroadcast: boolean;
		isBroadcastHost: boolean;
		isBroadcast: boolean;
		progress: number;
		bookmarkMarkers: GlobalPlayerSeekMarker[];
		combinedSeekMarkers: GlobalPlayerSeekMarker[];
		mostReplayed: number[] | null;
		suppressTooltip?: boolean;
		onSeek: (programSeconds: number) => void;
		onPreview: (programSeconds: number | null) => void;
	}

	let {
		variant,
		programBar,
		programTime,
		programMarkers,
		spoilersHidden,
		isLiveBroadcast,
		isBroadcastHost,
		isBroadcast,
		progress,
		bookmarkMarkers,
		combinedSeekMarkers,
		mostReplayed,
		suppressTooltip = false,
		onSeek,
		onPreview
	}: Props = $props();
</script>

{#if variant === 'overlay'}
	{#if programBar}
		<div class="absolute top-0 left-0 z-50 w-full -translate-y-1/2">
			<BroadcastProgramSeekBar
				bar={programBar}
				{programTime}
				markers={programMarkers}
				mostReplayed={programBar.mode === 'replay' ? mostReplayed : null}
				{spoilersHidden}
				{onSeek}
				{onPreview}
				class="relative z-80 max-md:pointer-events-none"
			/>
		</div>
	{:else if isLiveBroadcast && !isBroadcastHost}
		<div
			class="absolute top-0 left-0 z-50 w-full -translate-y-1/2 overflow-x-clip"
			aria-hidden="true"
		>
			<GlobalPlayerLiveProgress {progress} markers={bookmarkMarkers} />
		</div>
	{:else}
		<div class="absolute top-0 left-0 z-50 w-full -translate-y-1/2">
			<div class="relative w-full">
				<!-- The compact mobile bar is display-only: touch seeking lives in the drawer. -->
				<AudioPlayer.SeekBar
					class="relative z-80 max-md:pointer-events-none"
					{suppressTooltip}
					markers={combinedSeekMarkers}
					mostReplayed={isBroadcast ? null : mostReplayed}
				/>
			</div>
		</div>
	{/if}
{:else}
	<div class="w-full" data-vaul-no-drag="">
		{#if programBar}
			<div class="relative py-1">
				<BroadcastProgramSeekBar
					bar={programBar}
					{programTime}
					markers={programMarkers}
					mostReplayed={programBar.mode === 'replay' ? mostReplayed : null}
					{spoilersHidden}
					{onPreview}
					{onSeek}
					class="w-full"
				/>
			</div>
		{:else if isLiveBroadcast && !isBroadcastHost}
			<GlobalPlayerLiveProgress {progress} variant="drawer" />
		{:else}
			<div class="relative min-h-[54px]">
				<AudioPlayer.SeekBar
					class="w-full"
					markers={combinedSeekMarkers}
					mostReplayed={isBroadcast ? null : mostReplayed}
				/>
			</div>
		{/if}
	</div>
{/if}
