<script lang="ts">
	import type { Track } from '$lib/entities/audio';
	import {
		GlobalPlayerLiveProgress,
		GlobalPlayerMomentsPanel,
		GlobalPlayerSeekArea,
		GlobalPlayerSourceBadge,
		GlobalPlayerSpeedPopover,
		GlobalPlayerStatusBanner,
		GlobalPlayerTrackSummary,
		GlobalPlayerUndoSeek,
		type GlobalPlayerMoment
	} from '$lib/widgets/audio-player/ui/global-parts';
	import { DEMO_MARKERS, MOST_REPLAYED_TWO_PEAKS } from './fixtures';
	import BoardGuard from './BoardGuard.svelte';
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';

	const noop = () => {};

	// Demo props only: the components are real, the track/moments below replace audioStore data.
	const DEMO_TRACK: Track = {
		id: 'player-global-demo-chapter',
		url: '/demo/player-global.mp3',
		title: 'Глава 7. Ночной разговор',
		album: 'Тени над Невой',
		artwork: '/logo.webp',
		blurhash: null,
		bookId: 'player-global-demo-book',
		volumeId: 'player-global-demo-volume',
		duration: 3200,
		versionId: 'default'
	};

	const DEMO_MOMENTS: GlobalPlayerMoment[] = [
		{
			id: 'demo-moment-1',
			key: 'demo-moment-1',
			chapterId: 'player-global-demo-chapter',
			versionId: 'default',
			title: 'Появление стража',
			timestampSeconds: 120,
			illustrationId: null
		},
		{
			id: 'demo-moment-2',
			key: 'demo-moment-2',
			chapterId: 'player-global-demo-chapter',
			versionId: 'default',
			title: 'Карта острова',
			timestampSeconds: 480,
			illustrationId: 'demo-illustration-1'
		},
		{
			id: 'demo-moment-3',
			key: 'demo-moment-3',
			chapterId: 'player-global-demo-chapter',
			versionId: 'default',
			title: 'Кульминация',
			timestampSeconds: 900,
			illustrationId: null
		}
	];

	const emptyMoments: GlobalPlayerMoment[] = [];
</script>

<Specimen
	file="src/lib/widgets/audio-player/ui/global-parts/GlobalPlayerTrackSummary.svelte · GlobalPlayerSourceBadge.svelte"
	provenance="real"
	note="demo-props: трек, ссылка тома и source стендовые; разметка — настоящие части. desktop-ссылка ведёт через resolve, mini — только контент (обёрткой служит Drawer.Trigger)"
>
	<div class="ub-state-grid">
		<StateCell state="desktop · ссылка на том" provenance="real">
			<div class="w-[420px] max-w-full p-2">
				<GlobalPlayerTrackSummary
					variant="desktop"
					track={DEMO_TRACK}
					volumeHref="/books/player-global-demo-book/player-global-demo-volume"
					playbackSource="regular"
					showSourceBadge={true}
				/>
			</div>
		</StateCell>
		<StateCell state="desktop · без ссылки" provenance="real">
			<div class="w-[420px] max-w-full p-2">
				<GlobalPlayerTrackSummary
					variant="desktop"
					track={DEMO_TRACK}
					volumeHref={undefined}
					playbackSource="regular"
					showSourceBadge={true}
				/>
			</div>
		</StateCell>
		<StateCell state="mini · контент mini-bar" provenance="real">
			<div class="flex w-[420px] max-w-full items-center gap-3 p-2">
				<GlobalPlayerTrackSummary
					variant="mini"
					track={DEMO_TRACK}
					volumeHref={undefined}
					playbackSource="replay"
					showSourceBadge={true}
				/>
			</div>
		</StateCell>
		<StateCell state="source badge · live / replay / regular" provenance="real">
			<div class="flex items-center gap-2 p-2">
				<GlobalPlayerSourceBadge source="live" />
				<GlobalPlayerSourceBadge source="replay" />
				<GlobalPlayerSourceBadge source="regular" />
				<GlobalPlayerSourceBadge source="live" visible={false} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/global-parts/GlobalPlayerStatusBanner.svelte"
	provenance="real"
	note="demo-props: тексты ошибки/уведомления и noop-колбэки стендовые. Баннер absolute bottom-full — в ячейке он прижат к верхней кромке relative-обёртки, как над плеером"
>
	<div class="ub-state-grid">
		<StateCell state="error · role=alert" provenance="real">
			<div class="relative h-24 w-[480px] max-w-full rounded-md border border-border bg-background">
				<GlobalPlayerStatusBanner
					errorMessage="Не удалось воспроизвести главу"
					noticeMessage={null}
					onRetry={noop}
					onDismissError={noop}
					onDismissNotice={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="notice · role=status" provenance="real">
			<div class="relative h-24 w-[480px] max-w-full rounded-md border border-border bg-background">
				<GlobalPlayerStatusBanner
					errorMessage={null}
					noticeMessage="Глава добавлена в очередь воспроизведения"
					onRetry={noop}
					onDismissError={noop}
					onDismissNotice={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/global-parts/GlobalPlayerMomentsPanel.svelte"
	provenance="real"
	note="demo-props: моменты и текущая точка стендовые; isMomentLocked/momentDisplaySeconds/колбэки — noop-демо. Список, спойлеры, «Иллюстрация» и empty-состояние — настоящая разметка"
>
	<div class="ub-state-grid">
		<StateCell state="unlocked · current + illustration" provenance="real">
			<div class="w-[420px] max-w-full rounded-2xl border border-border/60 bg-muted/30 p-3">
				<GlobalPlayerMomentsPanel
					title="Моменты главы"
					moments={DEMO_MOMENTS}
					currentMoment={DEMO_MOMENTS[1]}
					isBroadcast={false}
					showSpoilers={true}
					canSeek={true}
					listClass="max-h-60"
					isMomentLocked={() => false}
					momentDisplaySeconds={(moment) => moment.timestampSeconds}
					onSeek={noop}
					onToggleSpoilers={noop}
					onClose={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="spoiler lock · showSpoilers=false" provenance="real">
			<div class="w-[420px] max-w-full rounded-2xl border border-border/60 bg-muted/30 p-3">
				<GlobalPlayerMomentsPanel
					title="Моменты главы"
					moments={DEMO_MOMENTS}
					currentMoment={DEMO_MOMENTS[0]}
					isBroadcast={false}
					showSpoilers={false}
					canSeek={true}
					listClass="max-h-60"
					isMomentLocked={(moment) => moment.id === 'demo-moment-3'}
					momentDisplaySeconds={(moment) => moment.timestampSeconds}
					onSeek={noop}
					onToggleSpoilers={noop}
					onClose={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="empty · «Моментов пока нет»" provenance="real">
			<div class="w-[420px] max-w-full rounded-2xl border border-border/60 bg-muted/30 p-3">
				<GlobalPlayerMomentsPanel
					title="Моменты главы"
					moments={emptyMoments}
					currentMoment={null}
					isBroadcast={false}
					showSpoilers={false}
					canSeek={true}
					listClass="max-h-60"
					isMomentLocked={() => false}
					momentDisplaySeconds={(moment) => moment.timestampSeconds}
					onSeek={noop}
					onToggleSpoilers={noop}
					onClose={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/global-parts/GlobalPlayerSpeedPopover.svelte · GlobalPlayerUndoSeek.svelte"
	provenance="real"
	note="demo-props: playbackRate/lastSeekFrom и noop-колбэки стендовые. Поповер absolute bottom-full прижат к низу relative-обёртки; undo — inline (слот drawer) и floating (sticky над плеером)"
>
	<div class="ub-state-grid">
		<StateCell state="speed · open 100%" provenance="real">
			<div class="relative h-[250px] w-[300px]">
				<div class="absolute inset-x-0 bottom-0">
					<GlobalPlayerSpeedPopover open={true} playbackRate={1} onSelect={noop} onClose={noop} />
				</div>
			</div>
		</StateCell>
		<StateCell state="speed · open 150%" provenance="real">
			<div class="relative h-[250px] w-[300px]">
				<div class="absolute inset-x-0 bottom-0">
					<GlobalPlayerSpeedPopover open={true} playbackRate={1.5} onSelect={noop} onClose={noop} />
				</div>
			</div>
		</StateCell>
		<StateCell state="undo · inline" provenance="real">
			<div
				class="flex h-16 w-[420px] max-w-full items-center justify-center rounded-xl bg-background"
			>
				<GlobalPlayerUndoSeek variant="inline" lastSeekFrom={95} onUndo={noop} onDismiss={noop} />
			</div>
		</StateCell>
		<StateCell state="undo · floating" provenance="real">
			<div class="w-[420px] max-w-full">
				<GlobalPlayerUndoSeek variant="floating" lastSeekFrom={95} onUndo={noop} onDismiss={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/global-parts/GlobalPlayerSeekArea.svelte · GlobalPlayerLiveProgress.svelte"
	provenance="real"
	note="demo-props: programBar=null, progress=42%, markers=DEMO_MARKERS. Live-ветки рисуют GlobalPlayerLiveProgress; regular-ветки монтируют настоящий AudioPlayer.SeekBar и читают прогресс из audioStore (на доске он обычно 0%), поэтому drag перехвачен BoardGuard"
>
	<div class="ub-state-grid">
		<StateCell state="drawer · live listener (read-only)" provenance="real">
			<div class="w-[420px] max-w-full">
				<GlobalPlayerSeekArea
					variant="drawer"
					programBar={null}
					programTime={0}
					programMarkers={[]}
					spoilersHidden={false}
					isLiveBroadcast={true}
					isBroadcastHost={false}
					isBroadcast={false}
					progress={42}
					bookmarkMarkers={DEMO_MARKERS}
					combinedSeekMarkers={DEMO_MARKERS}
					mostReplayed={null}
					onSeek={noop}
					onPreview={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="overlay · live listener + bookmark markers" provenance="real">
			<div class="relative mt-6 h-10 w-[420px] max-w-full">
				<GlobalPlayerSeekArea
					variant="overlay"
					programBar={null}
					programTime={0}
					programMarkers={[]}
					spoilersHidden={false}
					isLiveBroadcast={true}
					isBroadcastHost={false}
					isBroadcast={false}
					progress={42}
					bookmarkMarkers={DEMO_MARKERS}
					combinedSeekMarkers={DEMO_MARKERS}
					mostReplayed={null}
					onSeek={noop}
					onPreview={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="drawer · regular markers + most-replayed" provenance="real">
			<BoardGuard>
				<div class="w-[420px] max-w-full">
					<GlobalPlayerSeekArea
						variant="drawer"
						programBar={null}
						programTime={0}
						programMarkers={[]}
						spoilersHidden={false}
						isLiveBroadcast={false}
						isBroadcastHost={false}
						isBroadcast={false}
						progress={42}
						bookmarkMarkers={DEMO_MARKERS}
						combinedSeekMarkers={DEMO_MARKERS}
						mostReplayed={MOST_REPLAYED_TWO_PEAKS}
						onSeek={noop}
						onPreview={noop}
					/>
				</div>
			</BoardGuard>
		</StateCell>
		<StateCell state="live progress · 0% / 42% / 100%" provenance="real">
			<div class="flex w-[420px] max-w-full flex-col gap-3 p-2">
				<GlobalPlayerLiveProgress progress={0} />
				<GlobalPlayerLiveProgress progress={42} markers={DEMO_MARKERS} />
				<GlobalPlayerLiveProgress progress={100} />
				<GlobalPlayerLiveProgress progress={42} variant="drawer" />
			</div>
		</StateCell>
	</div>
</Specimen>
