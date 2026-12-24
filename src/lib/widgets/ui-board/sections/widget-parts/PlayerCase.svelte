<script lang="ts">
	import {
		Bookmark,
		Download,
		FastForward,
		Gauge,
		Loader2,
		Moon,
		Music,
		Pause,
		Play,
		Rewind,
		SkipBack,
		SkipForward,
		Volume2,
		X
	} from '@lucide/svelte';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	/** Showcase-состояния GlobalPlayer. Композиция статична: audioStore не мутируется. */
	type PlayerState = 'playing' | 'buffering' | 'paused' | 'error' | 'empty';

	let { state = 'playing' }: { state?: PlayerState } = $props();

	const TRACK = { title: 'Глава 7. Тихий океан', album: 'Том 2. Северный ветер' };
	const TOTAL_SECONDS = 18 * 60 + 45;
	const MARKERS = [
		{ id: 'bookmark-1', percent: 22, kind: 'bookmark' as const },
		{ id: 'illustration-1', percent: 54, kind: 'illustration' as const },
		{ id: 'moment-1', percent: 78, kind: 'moment' as const }
	];

	const isError = $derived(state === 'error');
	const isEmpty = $derived(state === 'empty');
	const isBuffering = $derived(state === 'buffering');
	const isPlaying = $derived(state === 'playing');
	const progress = $derived(
		state === 'playing'
			? 41
			: state === 'buffering'
				? 41
				: state === 'paused'
					? 18
					: isError
						? 23
						: 0
	);
	const buffered = $derived(
		state === 'playing'
			? 68
			: state === 'buffering'
				? 57
				: state === 'paused'
					? 34
					: isError
						? 30
						: 0
	);
	const currentSeconds = $derived(Math.round((progress / 100) * TOTAL_SECONDS));
	const remainingSeconds = $derived(Math.max(0, TOTAL_SECONDS - currentSeconds));
	const playLabel = $derived(
		isBuffering
			? strings.profile.loadingEllipsis
			: isPlaying
				? strings.player.pause
				: strings.player.play
	);

	/** Same h:mm:ss shape as AudioPlayer.TimeDisplay -> formatPlayerTime. */
	function formatPlayerTime(seconds: number): string {
		const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
		const hours = Math.floor(safe / 3600);
		const minutes = Math.floor((safe % 3600) / 60);
		return `${hours}:${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
	}

	function markerClass(kind: 'bookmark' | 'illustration' | 'moment'): string {
		return kind === 'moment'
			? 'bg-success-500'
			: kind === 'illustration'
				? 'bg-violet-500'
				: 'bg-warning-500';
	}
</script>

<div class="player-case" data-player-state={state} inert>
	{#if isEmpty}
		<AudioPlayer.Root
			class="w-full rounded-lg border-0 bg-background p-0 shadow-[0_0px_6px_0px] shadow-muted/40 md:border"
		>
			<div class="flex items-center gap-3 px-4 py-3">
				<span
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border bg-muted text-muted-foreground"
				>
					<Music class="h-4 w-4" aria-hidden="true" />
				</span>
				<div class="flex min-w-0 flex-col">
					<p class="text-sm font-medium text-muted-foreground">Очередь пуста</p>
					<p class="truncate text-xs text-muted-foreground">
						Выберите главу в списке, чтобы начать прослушивание
					</p>
				</div>
				<div class="ml-auto shrink-0">
					<Button
						variant="ghost"
						size="icon"
						aria-label={strings.player.play}
						title={strings.player.play}
						data-slot="audio-play-button"
						disabled
					>
						<Play fill="currentColor" aria-hidden="true" />
					</Button>
				</div>
			</div>
		</AudioPlayer.Root>
	{:else}
		<div class="relative" class:mt-9={isError}>
			{#if isError}
				<div
					class="absolute inset-x-0 bottom-full z-[100] flex items-center gap-2 rounded-t-lg border-b border-destructive/30 bg-destructive/10 px-4 py-1.5 text-xs text-destructive backdrop-blur"
					role="alert"
				>
					<span class="min-w-0 flex-1 text-left">{strings.player.audioErrorNetwork}</span>
					<Button
						variant="ghost"
						size="xs"
						class="h-5 px-1.5 text-[11px] font-semibold text-destructive hover:bg-destructive/10"
					>
						{strings.player.audioErrorRetry}
					</Button>
					<Button
						variant="ghost"
						size="icon-xs"
						class="size-4 rounded-full p-0.5 text-destructive/70 hover:bg-destructive/10"
						aria-label={strings.player.audioErrorDismiss}
					>
						<X class="size-3.5" aria-hidden="true" />
					</Button>
				</div>
			{/if}
			<AudioPlayer.Root
				class="relative w-full rounded-lg border-0 bg-background p-0 shadow-[0_0px_6px_0px] shadow-muted/40 md:border"
			>
				<!-- Статичная имитация AudioSeekSlider: буфер, прогресс и метки закладок/иллюстраций/моментов. -->
				<div class="absolute top-0 left-0 z-50 w-full -translate-y-1/2">
					<div class="relative w-full py-5">
						<div class="relative h-1 w-full rounded-full bg-muted/60">
							<div
								class="absolute left-0 h-full w-full origin-left rounded-full bg-muted-foreground/40"
								style="transform: scaleX({buffered / 100})"
							></div>
							<div
								class="absolute left-0 h-full w-full origin-left rounded-full bg-primary"
								style="transform: scaleX({progress / 100})"
							></div>
							{#each MARKERS as marker (marker.id)}
								<span
									class="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.9)] {markerClass(
										marker.kind
									)}"
									style="left: {marker.percent}%"
								></span>
							{/each}
							<span
								class="pointer-events-none absolute top-1/2 z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-sm"
								style="left: {progress}%"
							></span>
						</div>
					</div>
				</div>

				<div class="px-4 py-2">
					<AudioPlayer.ControlBar
						class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3"
					>
						<!-- Left: cover + track + bookmark -->
						<div class="flex min-w-0 items-center gap-1.5">
							<div class="flex min-w-0 items-center gap-2">
								<span
									class="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border bg-gradient-to-br from-primary/25 via-violet-500/20 to-pink-500/20 text-primary"
								>
									<Music class="h-4 w-4" aria-hidden="true" />
								</span>
								<div class="flex min-w-0 flex-col">
									<p class="flex min-w-0 items-center gap-1.5 text-sm font-medium">
										<span class="truncate">{TRACK.title}</span>
									</p>
									<p class="truncate text-xs text-muted-foreground">{TRACK.album}</p>
								</div>
							</div>
							<Button
								variant="ghost"
								size="icon"
								class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
								aria-label={strings.player.addBookmark}
								title={strings.player.addBookmark}
							>
								<Bookmark class="h-4 w-4" aria-hidden="true" />
							</Button>
						</div>

						<!-- Center: times + transport controls -->
						<div class="flex items-center justify-center gap-2 lg:gap-3">
							<time class="w-14 shrink-0 text-right font-mono text-sm tabular-nums lg:w-16">
								{formatPlayerTime(currentSeconds)}
							</time>
							<AudioPlayer.ControlGroup
								class="flex items-center justify-center gap-2 text-center lg:gap-4"
							>
								<Button
									variant="ghost"
									size="icon"
									aria-label={strings.player.prevTrack}
									title={strings.player.prevTrack}
								>
									<SkipBack fill="currentColor" aria-hidden="true" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									aria-label={strings.player.rewind}
									title={strings.player.rewind}
								>
									<Rewind fill="currentColor" aria-hidden="true" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									class="group/play"
									aria-label={playLabel}
									title={playLabel}
									data-slot="audio-play-button"
								>
									{#if isBuffering}
										<Loader2 class="animate-spin group-hover/play:hidden" aria-hidden="true" />
										<Pause
											class="hidden group-hover/play:block"
											fill="currentColor"
											aria-hidden="true"
										/>
									{:else if isPlaying}
										<Pause fill="currentColor" aria-hidden="true" />
									{:else}
										<Play fill="currentColor" aria-hidden="true" />
									{/if}
								</Button>
								<Button
									variant="ghost"
									size="icon"
									aria-label={strings.player.fastForward}
									title={strings.player.fastForward}
								>
									<FastForward fill="currentColor" aria-hidden="true" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									aria-label={strings.player.nextTrack}
									title={strings.player.nextTrack}
								>
									<SkipForward fill="currentColor" aria-hidden="true" />
								</Button>
							</AudioPlayer.ControlGroup>
							<time class="w-14 shrink-0 text-left font-mono text-sm tabular-nums lg:w-16">
								{formatPlayerTime(remainingSeconds)}
							</time>
						</div>

						<!-- Right: download / sleep / speed / volume (иконки GlobalPlayer) -->
						<div class="flex min-w-0 items-center justify-end gap-1.5 lg:gap-2">
							<Button
								variant="outline"
								size="icon"
								class="hidden md:flex"
								aria-label={strings.player.downloadOffline}
								title={strings.player.downloadOffline}
							>
								<Download class="h-4 w-4" aria-hidden="true" />
							</Button>
							<Button
								variant="outline"
								size="icon"
								class="hidden md:flex"
								aria-label={strings.player.sleepTimer}
								title={strings.player.sleepTimer}
							>
								<Moon class="h-4 w-4" aria-hidden="true" />
							</Button>
							<Button
								variant="outline"
								size="icon"
								class="hidden md:flex"
								aria-label={strings.player.speedTooltip(100)}
								title={strings.player.speedTooltip(100)}
							>
								<Gauge class="h-4 w-4" aria-hidden="true" />
							</Button>
							<Button
								variant="outline"
								size="icon"
								class="hidden md:flex"
								aria-label={strings.player.volumeTooltip(80)}
								title={strings.player.volumeTooltip(80)}
							>
								<Volume2 class="h-4 w-4 text-primary" aria-hidden="true" />
							</Button>
						</div>
					</AudioPlayer.ControlBar>
				</div>
			</AudioPlayer.Root>
		</div>
	{/if}
</div>

<style>
	.player-case {
		width: 100%;
		padding-top: 24px;
	}
</style>
