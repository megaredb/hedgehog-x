<script lang="ts">
	import * as Tooltip from '$lib/shared/ui/tooltip';
	import { audioStore } from '$lib/features/audio-player';
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import ShellCase from './player-parts/ShellCase.svelte';
	import ButtonCase from './player-parts/ButtonCase.svelte';
	import TransportCase from './player-parts/TransportCase.svelte';
	import ControlsCase from './player-parts/ControlsCase.svelte';
	import SeekBarCase from './player-parts/SeekBarCase.svelte';
	import SeekSliderCase from './player-parts/SeekSliderCase.svelte';
	import WaveCase from './player-parts/WaveCase.svelte';
	import DownloadCase from './player-parts/DownloadCase.svelte';
	import PlayerGlobalCases from './player-parts/PlayerGlobalCases.svelte';
	import PlayerSeekCases from './player-parts/PlayerSeekCases.svelte';
	import PlayerControlsCases from './player-parts/PlayerControlsCases.svelte';
	import {
		DEMO_MARKERS,
		MOST_REPLAYED_TWO_PEAKS,
		MOST_REPLAYED_FOUR_PEAKS,
		MOST_REPLAYED_SINGLE_PEAK,
		MOST_REPLAYED_FLAT
	} from './player-parts/fixtures';

	const storeLine = $derived.by(() => {
		const track = audioStore.currentTrack;
		return [
			`currentTrack = ${track ? `«${track.title ?? 'без названия'}»` : 'null'}`,
			`isPlaying = ${audioStore.isPlaying}`,
			`duration = ${audioStore.duration}`,
			`queue = ${audioStore.queue.length}`
		].join(' · ');
	});
</script>

<BoardSection
	id="level-player-parts"
	index="12"
	title="player parts — настоящие компоненты плеера"
	subtitle="Каждый образец — реальный компонент из src/lib/widgets/audio-player/ui/player/*.svelte, смонтированный as-is: обёртки Root/ControlBar/ControlGroup, кнопки, транспорт, AudioPlayerSeekBar, AudioSeekSlider с метками и most-replayed, MostReplayedWave, TimeDisplay, Volume/Speed/SleepTimer, Download. Разметка не копируется; board-обёртка BoardGuard лишь перехватывает активацию, меняющую общий audioStore."
>
	<p class="ub-small player-parts-lede">
		На <code>/dev/ui-board</code> общий store в стартовом состоянии: <code>{storeLine}</code>.
		Поэтому транспортные кнопки показывают настоящее disabled-состояние (Play — иконка Play при
		<code>isPlaying=false</code>), а seek без пропсов — 0%. Если в localStorage браузера сохранён
		последний трек, store оживёт — это тоже настоящее поведение компонентов. Действия, меняющие
		store (клик, drag, wheel, клавиатура), перехватываются <code>BoardGuard</code>; наведение,
		tooltip, hover-волна и volume-popover продолжают работать.
	</p>

	<Tooltip.Provider delayDuration={200}>
		<!-- 1. Root / ControlBar / ControlGroup -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player.svelte · audio-player-control-bar.svelte · audio-player-control-group.svelte"
			provenance="real"
			note="настоящие Root → ControlBar → ControlGroup; внутри — реальные TimeDisplay/Play/SkipBack/Rewind/FastForward; варианты variant=compact и variant=stacked"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="compact · variant" provenance="real">
					<ShellCase variant="compact" />
				</StateCell>
				<StateCell state="stacked · variant" provenance="real">
					<ShellCase variant="stacked" />
				</StateCell>
			</div>
		</Specimen>

		<!-- 2. AudioPlayerButton -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player-button.svelte"
			provenance="real"
			note="настоящий AudioPlayerButton c Tooltip.Root/Trigger/Content (провайдер смонтирован в секции); наведите на кнопку — реальная подсказка; variant/size/disabled — реальные props"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="ghost · icon" provenance="real">
					<ButtonCase variant="ghost" size="icon" icon="bookmark" />
				</StateCell>
				<StateCell state="outline · icon" provenance="real">
					<ButtonCase variant="outline" size="icon" icon="download" />
				</StateCell>
				<StateCell state="secondary · icon-sm" provenance="real">
					<ButtonCase variant="secondary" size="icon-sm" icon="play" />
				</StateCell>
				<StateCell state="disabled · outline" provenance="real">
					<ButtonCase variant="outline" size="icon" icon="play" disabled={true} />
				</StateCell>
			</div>
		</Specimen>

		<!-- 3. Transport: Play / SkipBack / SkipForward / Rewind / FastForward -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player-play.svelte · audio-player-skip-back.svelte · audio-player-skip-forward.svelte · audio-player-rewind.svelte · audio-player-fast-forward.svelte"
			provenance="real"
			note="настоящие кнопки транспорта; без currentTrack они disabled (isPlaying=false → иконка Play, а не Pause); pause-состояние Play (иконка Pause при isPlaying=true) без живого audioStore недостижимо и не подменяется копией разметки"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="play · paused / no-track disabled" provenance="real">
					<TransportCase kind="play" />
				</StateCell>
				<StateCell state="skip-back · disabled" provenance="real">
					<TransportCase kind="skip-back" />
				</StateCell>
				<StateCell state="skip-forward · disabled" provenance="real">
					<TransportCase kind="skip-forward" />
				</StateCell>
				<StateCell state="rewind · disabled" provenance="real">
					<TransportCase kind="rewind" />
				</StateCell>
				<StateCell state="fast-forward · disabled" provenance="real">
					<TransportCase kind="fast-forward" />
				</StateCell>
			</div>
		</Specimen>

		<!-- 4. AudioPlayerSeekBar -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player-seek-bar.svelte"
			provenance="real"
			note="AudioPlayerSeekBar берёт progress/buffered из audioStore (duration=0 → 0%/0%); markers и mostReplayed — реальные props; волна появляется на hover, тёмная подложка — чтобы белая обводка была видна в светлой теме"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="store 0% · default" provenance="real">
					<SeekBarCase />
				</StateCell>
				<StateCell state="store 0% · markers + mostReplayed" provenance="real">
					<SeekBarCase markers={DEMO_MARKERS} mostReplayed={MOST_REPLAYED_TWO_PEAKS} />
				</StateCell>
			</div>
		</Specimen>

		<!-- 5. AudioSeekSlider (direct props) -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-seek-slider.svelte"
			provenance="real"
			note="AudioSeekSlider напрямую с реальными props value/bufferValue/markers/mostReplayed; наведите на полосу — tooltip, пик most-replayed и волна; drag/click перехвачены BoardGuard"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="0% · empty" provenance="real">
					<SeekSliderCase value={0} bufferValue={0} />
				</StateCell>
				<StateCell state="buffer · value 0, buffer 70" provenance="real">
					<SeekSliderCase value={0} bufferValue={70} />
				</StateCell>
				<StateCell state="value 38 · buffer 64" provenance="real">
					<SeekSliderCase value={38} bufferValue={64} />
				</StateCell>
				<StateCell state="100% · complete" provenance="real">
					<SeekSliderCase value={100} bufferValue={100} />
				</StateCell>
				<StateCell state="markers · bookmark / illustration / moment" provenance="real">
					<SeekSliderCase value={48} bufferValue={82} markers={DEMO_MARKERS} />
				</StateCell>
				<StateCell state="most-replayed · 100 buckets (hover)" provenance="real">
					<SeekSliderCase
						value={52}
						bufferValue={86}
						markers={DEMO_MARKERS}
						mostReplayed={MOST_REPLAYED_TWO_PEAKS}
					/>
				</StateCell>
				<StateCell state="disabled" provenance="real">
					<SeekSliderCase value={30} bufferValue={60} disabled={true} />
				</StateCell>
			</div>
		</Specimen>

		<!-- 6. MostReplayedWave -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/most-replayed-wave.svelte"
			provenance="real"
			note="настоящий MostReplayedWave; buckets — 100 значений 0..1 в формате normalizeMostReplayedScores (стендовые данные, не из БД), пики ≥ 0.85; тёмная подложка — белая обводка волны"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="two peaks · 100 buckets" provenance="real">
					<WaveCase buckets={MOST_REPLAYED_TWO_PEAKS} />
				</StateCell>
				<StateCell state="four peaks · 100 buckets" provenance="real">
					<WaveCase buckets={MOST_REPLAYED_FOUR_PEAKS} />
				</StateCell>
				<StateCell state="single peak · 100 buckets" provenance="real">
					<WaveCase buckets={MOST_REPLAYED_SINGLE_PEAK} />
				</StateCell>
				<StateCell state="flat zeros · 100 buckets" provenance="real">
					<WaveCase buckets={MOST_REPLAYED_FLAT} />
				</StateCell>
			</div>
		</Specimen>

		<!-- 7. TimeDisplay -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player-time-display.svelte"
			provenance="real"
			note="реальные props programTime/programDuration, remaining, showChapterTime и onToggleTime (no-op на доске); без programTime компонент читает store → 0:00:00"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="programTime 412 / programDuration 3600" provenance="real">
					<div class="time-display-case">
						<Player.TimeDisplay programTime={412} programDuration={3600} />
					</div>
				</StateCell>
				<StateCell state="remaining · program" provenance="real">
					<div class="time-display-case">
						<Player.TimeDisplay programTime={412} programDuration={3600} remaining={true} />
					</div>
				</StateCell>
				<StateCell state="toggleable · program (button)" provenance="real">
					<div class="time-display-case">
						<Player.TimeDisplay programTime={412} programDuration={3600} onToggleTime={() => {}} />
					</div>
				</StateCell>
				<StateCell state="showChapterTime · store" provenance="real">
					<div class="time-display-case">
						<Player.TimeDisplay programTime={412} programDuration={3600} showChapterTime={true} />
					</div>
				</StateCell>
				<StateCell state="store time · 0:00:00" provenance="real">
					<div class="time-display-case">
						<Player.TimeDisplay />
					</div>
				</StateCell>
			</div>
		</Specimen>

		<!-- 8. Volume / Speed / SleepTimer -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player-volume.svelte · audio-player-speed.svelte · audio-player-sleep-timer.svelte"
			provenance="real"
			note="настоящие controls; production-классы hidden md:flex (на узком экране скрыты). BoardGuard блокирует click/pointer/wheel/keydown: volume-popover открывается hover'ом, но громкость не меняется; dropdown скорости и modal таймера требуют клика и на доске не открываются — это ограничение стенда, а не заглушка"
		>
			<div class="ub-state-grid player-parts-grid">
				<StateCell state="volume · closed (hover → popover)" provenance="real">
					<ControlsCase control="volume" />
				</StateCell>
				<StateCell state="speed · closed (100%)" provenance="real">
					<ControlsCase control="speed" />
				</StateCell>
				<StateCell state="sleep-timer · closed" provenance="real">
					<ControlsCase control="sleep-timer" />
				</StateCell>
			</div>
		</Specimen>

		<!-- 9. AudioPlayerDownload -->
		<Specimen
			file="src/lib/widgets/audio-player/ui/player/audio-player-download.svelte"
			provenance="real"
			note="настоящий AudioPlayerDownload: без currentTrack внешний if по currentChapter рендерит пустой DOM (реальное empty-поведение); useDexie-запрос уходит в fallback undefined"
		>
			<StateCell
				state={audioStore.currentTrack ? 'currentTrack есть' : 'currentTrack = null · empty DOM'}
				provenance="real"
			>
				<DownloadCase />
			</StateCell>
		</Specimen>
		<PlayerGlobalCases />
		<PlayerSeekCases />
		<PlayerControlsCases />
	</Tooltip.Provider>
</BoardSection>

<style>
	.player-parts-lede {
		max-width: 1080px;
		margin-top: -28px;
		line-height: 1.65;
	}
	.player-parts-grid {
		max-width: 1940px;
	}
	.time-display-case {
		display: flex;
		align-items: center;
		min-height: 36px;
		padding: 6px 12px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--card);
	}
</style>
