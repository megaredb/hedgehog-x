<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import BoardGuard from './BoardGuard.svelte';
	import { getBroadcastProgramBarRuns } from '$lib/entities/broadcast';
	import type { BroadcastProgramBar, BroadcastProgressMarker } from '$lib/entities/broadcast';
	import { AudioSeekSlider } from '$lib/widgets/audio-player/ui/player';
	import BroadcastProgramSeekBar from '$lib/widgets/audio-player/ui/BroadcastProgramSeekBar.svelte';
	import {
		AudioSeekMarkers,
		AudioSeekTrack,
		ProgramSeekTrack,
		seekPercentFromPosition,
		type SeekMarker
	} from '$lib/widgets/audio-player/ui/seek-parts';

	const noop = () => {};

	// Demo-props: static fixtures for the board; audioStore and the broadcast host are not connected.
	const seekMarkers: SeekMarker[] = [
		{ id: 'seek-demo-bookmark', percent: 14, note: 'Заметка: вернуться к переправе' },
		{ id: 'seek-demo-illustration', percent: 36, endPercent: 44, kind: 'illustration' },
		{ id: 'seek-demo-moment', percent: 66, kind: 'moment', note: 'Развязка' },
		{ id: 'seek-demo-bookmark-2', percent: 84, note: 'Закладка: эпилог' }
	];

	const demoMostReplayed = Array.from({ length: 100 }, (_, index) => {
		const distance = Math.abs(index - 38);
		return distance < 8 ? Math.round(95 - distance * 9) : 12 + (index % 7);
	});

	const replayBar: BroadcastProgramBar = {
		version: 1,
		mode: 'replay',
		broadcastId: 'player-seek-demo-replay',
		programDurationSeconds: 600,
		canSeek: true,
		items: [],
		segments: [
			{
				id: 'player-seek-demo-seg-1',
				itemId: 'player-seek-demo-item-1',
				itemIndex: 0,
				title: 'Глава 1. Ночь у реки',
				programStartSeconds: 0,
				programEndSeconds: 180,
				audioStartSeconds: 0,
				audioEndSeconds: 180,
				playbackRate: 1
			},
			{
				id: 'player-seek-demo-seg-2',
				itemId: 'player-seek-demo-item-2',
				itemIndex: 1,
				title: 'Глава 2. Дом на холме',
				programStartSeconds: 220,
				programEndSeconds: 420,
				audioStartSeconds: 40,
				audioEndSeconds: 240,
				playbackRate: 1.25
			},
			{
				id: 'player-seek-demo-seg-3',
				itemId: 'player-seek-demo-item-3',
				itemIndex: 2,
				title: 'Эпилог',
				programStartSeconds: 450,
				programEndSeconds: 600,
				audioStartSeconds: 0,
				audioEndSeconds: 150,
				playbackRate: 1
			}
		]
	};

	const replayRuns = getBroadcastProgramBarRuns(replayBar);
	const gapRunId = replayRuns.find((run) => run.kind === 'gap')?.id ?? null;

	const programMarkers: BroadcastProgressMarker[] = [
		{
			id: 'player-seek-demo-bookmark',
			sourceId: 'player-seek-demo-bookmark',
			kind: 'bookmark',
			programTimeSeconds: 62,
			endProgramTimeSeconds: null,
			localTimeSeconds: 62,
			itemId: 'player-seek-demo-item-1',
			itemTitle: 'Глава 1. Ночь у реки',
			volumeTitle: 'Том 1',
			chapterBadge: 'Глава 1',
			label: 'Заметка: вернуться к переправе',
			caption: null
		},
		{
			id: 'player-seek-demo-illustration',
			sourceId: 'player-seek-demo-illustration',
			kind: 'illustration',
			programTimeSeconds: 230,
			endProgramTimeSeconds: 280,
			localTimeSeconds: 40,
			itemId: 'player-seek-demo-item-2',
			itemTitle: 'Глава 2. Дом на холме',
			volumeTitle: 'Том 1',
			chapterBadge: 'Глава 2',
			label: 'Иллюстрация: дом на холме',
			caption: 'Гравюра из архивного издания'
		},
		{
			id: 'player-seek-demo-moment',
			sourceId: 'player-seek-demo-moment',
			kind: 'moment',
			programTimeSeconds: 470,
			endProgramTimeSeconds: null,
			localTimeSeconds: 20,
			itemId: 'player-seek-demo-item-3',
			itemTitle: 'Эпилог',
			volumeTitle: 'Том 2',
			chapterBadge: 'Эпилог',
			label: 'Развязка',
			caption: 'Спойлер: кто открыл дверь'
		}
	];

	const hoveredIllustration = new Set(['player-seek-demo-illustration']);
	const noHoveredMarkers = new Set<string>();
	const dialogueTime = 230;
	const dialogueCursor = seekPercentFromPosition(dialogueTime, replayBar.programDurationSeconds);
	const pauseTime = 180;
	const pauseCursor = seekPercentFromPosition(pauseTime, replayBar.programDurationSeconds);
	const emptyMarkers: SeekMarker[] = [];
</script>

<Specimen
	file="src/lib/widgets/audio-player/ui/seek-parts/AudioSeekTrack.svelte"
	provenance="real"
	note="w21 player-seek: дорожка AudioSeekSlider после разложения — buffer/progress, zoom-окно, метки, слой волны. demo-props (mock): value/bufferValue/markers/zoom; audioStore не подключён."
>
	<div class="ub-state-grid">
		<StateCell state="audio track · 38% / буфер 64% · метки всех типов" provenance="real">
			<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-4">
				<div class="relative">
					<AudioSeekTrack
						value={38}
						bufferValue={64}
						markers={seekMarkers}
						zoomFactor={1}
						zoomAnchorPercent={38}
						isDragging={false}
						isHovering={false}
					/>
				</div>
			</div>
		</StateCell>
		<StateCell state="audio track · hover · zoom ×4 · окно 37.5–62.5%" provenance="real">
			<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-4">
				<div class="relative">
					<AudioSeekTrack
						value={50}
						bufferValue={88}
						markers={seekMarkers}
						zoomFactor={4}
						zoomAnchorPercent={50}
						isDragging={true}
						isHovering={true}
					/>
				</div>
			</div>
		</StateCell>
		<StateCell state="audio track · пусто · 0%" provenance="real">
			<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-4">
				<div class="relative">
					<AudioSeekTrack
						value={0}
						bufferValue={0}
						markers={emptyMarkers}
						zoomFactor={1}
						zoomAnchorPercent={0}
						isDragging={false}
						isHovering={false}
					/>
				</div>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/seek-parts/AudioSeekMarkers.svelte"
	provenance="real"
	note="w21 player-seek: маркеры дорожки вынесены в отдельную часть; тон закладки/иллюстрации/момента общий с broadcast-полосой. demo-props (mock): markers."
>
	<div class="ub-state-grid">
		<StateCell state="markers · закладки + диапазон иллюстрации + момент" provenance="real">
			<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-5">
				<div class="relative h-2 w-full rounded-full bg-muted/60">
					<AudioSeekMarkers markers={seekMarkers} />
				</div>
			</div>
		</StateCell>
		<StateCell state="markers · только диапазон" provenance="real">
			<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-5">
				<div class="relative h-2 w-full rounded-full bg-muted/60">
					<AudioSeekMarkers markers={[seekMarkers[1]]} />
				</div>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/seek-parts/ProgramSeekTrack.svelte"
	provenance="real"
	note="w21 player-seek: дорожка BroadcastProgramSeekBar — runs с паузами, метки, курсор и нативный range. demo-props (mock): bar/runs/markers/время; host не подключён, onSeek/onPreview no-op."
>
	<div class="ub-state-grid">
		<StateCell state="program · replay · курсор 03:50 · hover метки-диапазона" provenance="real">
			<BoardGuard>
				<div class="relative flex h-5 w-[560px] max-w-full touch-none items-center select-none">
					<ProgramSeekTrack
						runs={replayRuns}
						duration={replayBar.programDurationSeconds}
						markers={programMarkers}
						safeProgramTime={dialogueTime}
						displayedTime={dialogueTime}
						cursorPercent={dialogueCursor}
						hoveredRunId={null}
						hoveredMarkerIds={hoveredIllustration}
						spoilersHidden={false}
						interactive={true}
						onRangeInput={noop}
						onRangeCommit={noop}
					/>
				</div>
			</BoardGuard>
		</StateCell>
		<StateCell state="program · 03:00 · hover паузы · спойлеры скрыты" provenance="real">
			<BoardGuard>
				<div class="relative flex h-5 w-[560px] max-w-full touch-none items-center select-none">
					<ProgramSeekTrack
						runs={replayRuns}
						duration={replayBar.programDurationSeconds}
						markers={programMarkers}
						safeProgramTime={pauseTime}
						displayedTime={pauseTime}
						cursorPercent={pauseCursor}
						hoveredRunId={gapRunId}
						hoveredMarkerIds={noHoveredMarkers}
						spoilersHidden={true}
						interactive={false}
						onRangeInput={noop}
						onRangeCommit={noop}
					/>
				</div>
			</BoardGuard>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/player/audio-seek-slider.svelte"
	provenance="real"
	note="w21 player-seek: AudioSeekSlider после разложения — контейнер собирает AudioSeekTrack, AudioSeekTooltip, AudioSeekThumb и AudioSeekInput. demo-props (mock): value/bufferValue/markers/mostReplayed; hover даёт tooltip, BoardGuard блокирует seek в audioStore."
>
	<div class="ub-state-grid">
		<StateCell state="seek slider · 38% · buffer 64% · метки · most-replayed" provenance="real">
			<BoardGuard>
				<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px]">
					<AudioSeekSlider
						value={38}
						bufferValue={64}
						markers={seekMarkers}
						mostReplayed={demoMostReplayed}
					/>
				</div>
			</BoardGuard>
		</StateCell>
		<StateCell state="seek slider · disabled · 30%" provenance="real">
			<BoardGuard>
				<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px]">
					<AudioSeekSlider value={30} bufferValue={60} disabled={true} />
				</div>
			</BoardGuard>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/BroadcastProgramSeekBar.svelte"
	provenance="real"
	note="w21 player-seek: BroadcastProgramSeekBar после разложения — контейнер hover/drag/коммита, ProgramSeekTrack + ProgramSeekTooltip. demo-props (mock): replay-bar, маркеры и programTime; onSeek no-op, BoardGuard глушит ввод."
>
	<div class="ub-state-grid">
		<StateCell state="program bar · replay · курсор 03:50 · доступный seek" provenance="real">
			<BoardGuard>
				<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-5">
					<BroadcastProgramSeekBar
						bar={replayBar}
						programTime={dialogueTime}
						markers={programMarkers}
						spoilersHidden={false}
						onSeek={noop}
						onPreview={noop}
					/>
				</div>
			</BoardGuard>
		</StateCell>
		<StateCell state="program bar · read-only (onSeek не передан)" provenance="real">
			<BoardGuard>
				<div class="w-[560px] max-w-full rounded-[10px] bg-[#111318] px-[18px] py-5">
					<BroadcastProgramSeekBar
						bar={replayBar}
						programTime={pauseTime}
						markers={programMarkers}
						spoilersHidden={true}
					/>
				</div>
			</BoardGuard>
		</StateCell>
	</div>
</Specimen>
