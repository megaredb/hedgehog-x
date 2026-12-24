<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		PlayStateIcon,
		SleepTimerPicker,
		SpeedPanel,
		VolumePanel,
		type SleepDuration
	} from '$lib/widgets/audio-player/ui/control-parts';

	// Demo props: значения ползунков, mute-флаги и выбранный пресет — стендовые фикстуры;
	// обработчики — no-op, к audioStore компоненты не подключены.
	const noop = () => {};
	const sleepEnd: SleepDuration = 'end_of_track';
</script>

<Specimen
	file="src/lib/widgets/audio-player/ui/control-parts/VolumePanel.svelte"
	provenance="real"
	note="w21-player-controls: настоящая вынесенная панель громкости (slider + mute); demo-props percent/muted — стендовые значения, onValueChange/onToggleMute — no-op"
>
	<div class="ub-state-grid">
		<StateCell state="42% · unmuted" provenance="real">
			<VolumePanel
				id="audio-volume-panel-case-42"
				percent={42}
				muted={false}
				onValueChange={noop}
				onToggleMute={noop}
			/>
		</StateCell>
		<StateCell state="0% · muted" provenance="real">
			<VolumePanel
				id="audio-volume-panel-case-muted"
				percent={0}
				muted={true}
				onValueChange={noop}
				onToggleMute={noop}
			/>
		</StateCell>
		<StateCell state="100% · max" provenance="real">
			<VolumePanel
				id="audio-volume-panel-case-100"
				percent={100}
				muted={false}
				onValueChange={noop}
				onToggleMute={noop}
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/control-parts/SpeedPanel.svelte"
	provenance="real"
	note="w21-player-controls: настоящая панель скорости (reset-процент, vertical slider, Gauge); demo-props percent — стендовые значения, обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="100% · default" provenance="real">
			<SpeedPanel percent={100} onValueChange={noop} onReset={noop} />
		</StateCell>
		<StateCell state="150% · non-default" provenance="real">
			<SpeedPanel percent={150} onValueChange={noop} onReset={noop} />
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/control-parts/SleepTimerPicker.svelte"
	provenance="real"
	note="w21-player-controls: настоящий WheelPicker + quick-presets из таймера сна; demo-prop value — стендовый выбор, onValueChange no-op; пресеты и подписи — реальные strings.player"
>
	<div class="ub-state-grid">
		<StateCell state="selected 30 мин" provenance="real">
			<div class="min-w-[320px]">
				<SleepTimerPicker value={30} onValueChange={noop} />
			</div>
		</StateCell>
		<StateCell state="selected «В конце главы»" provenance="real">
			<div class="min-w-[320px]">
				<SleepTimerPicker value={sleepEnd} onValueChange={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/audio-player/ui/control-parts/PlayStateIcon.svelte"
	provenance="real"
	note="w21-player-controls: иконка Play-кнопки, вынесенная из audio-player-play; demo-props loading/playing — стендовые состояния; hover-подмена на Pause/Play требует ancestor group/play"
>
	<div class="ub-state-grid">
		<StateCell state="paused · play" provenance="real">
			<div class="group/play flex size-8 items-center justify-center">
				<PlayStateIcon loading={false} playing={false} />
			</div>
		</StateCell>
		<StateCell state="playing · pause" provenance="real">
			<div class="group/play flex size-8 items-center justify-center">
				<PlayStateIcon loading={false} playing={true} />
			</div>
		</StateCell>
		<StateCell state="loading · spinner" provenance="real">
			<div class="group/play flex size-8 items-center justify-center">
				<PlayStateIcon loading={true} playing={false} />
			</div>
		</StateCell>
	</div>
</Specimen>
