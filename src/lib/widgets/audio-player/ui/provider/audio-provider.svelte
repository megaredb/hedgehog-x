<script lang="ts">
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { Track } from '$lib/entities/audio';
	import { audioStore } from '$lib/features/audio-player';
	import {
		createAudioProviderRuntime,
		createAudioRetry,
		createAutoAdvanceController,
		createReplayGapController,
		createTimeUpdateHandler,
		registerAudioProviderHandlers,
		registerMediaSessionEffects,
		registerProviderSyncEffects,
		registerSeekEndEffect,
		registerTrackLoadEffect
	} from './runtime';

	interface Props {
		tracks?: Track[];
		children: Snippet;
	}

	let { tracks = [], children }: Props = $props();

	// ─── Composition root ───────────────────────────────────────────────────────
	const runtime = createAudioProviderRuntime();
	const replayGap = createReplayGapController();
	const autoAdvance = createAutoAdvanceController(runtime);
	const retry = createAudioRetry(runtime);
	const timeUpdate = createTimeUpdateHandler(runtime, {
		prepareNext: autoAdvance.prepareNextTrackForAutoAdvance
	});
	const media = registerMediaSessionEffects(runtime);

	// ─── Sync tracks prop → store ───────────────────────────────────────────────
	$effect(() => {
		if (!tracks || tracks.length === 0) return;
		const q = audioStore.queue;
		const changed =
			q.length === 0 || q.length !== tracks.length || q.some((t, i) => t.id !== tracks[i]?.id);
		if (changed) {
			audioStore.queue = tracks;
			if (!audioStore.currentTrack) audioStore.currentTrack = tracks[0] ?? null;
			if (audioStore.currentQueueIndex === -1) audioStore.currentQueueIndex = 0;
		}
	});

	registerSeekEndEffect(runtime, timeUpdate);

	// Handler registration is a user effect registered before the effects that
	// call htmlAudio.* — they require htmlAudio.init() (called from onMount).
	onMount(() =>
		registerAudioProviderHandlers({
			runtime,
			media,
			replayGap,
			autoAdvance,
			retry,
			timeUpdate
		})
	);

	registerProviderSyncEffects();
	registerTrackLoadEffect({ runtime, clearPreparedNext: autoAdvance.clearPreparedNext });
</script>

{@render children()}
