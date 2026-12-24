<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import PlayerCase from './widget-parts/PlayerCase.svelte';
	import VolumeHeaderCase from './widget-parts/VolumeHeaderCase.svelte';
	import ChapterListCase from './widget-parts/ChapterListCase.svelte';
	import SubscriptionStatusCard from './widget-parts/SubscriptionStatusCard.svelte';
	import AnalyticsActivityCard from './widget-parts/AnalyticsActivityCard.svelte';
	import AnalyticsRatingCard from './widget-parts/AnalyticsRatingCard.svelte';
</script>

<BoardSection
	id="level-widgets"
	index="04"
	title="widgets — финальные композиции"
	subtitle="Крупные составные блоки из реальных виджетов и shared/ui: глобальный плеер, шапка тома, списки глав, статус подписки, графики и рейтинги. Сцены статичны (inert): аудио, сеть, Dexie и audioStore не затрагиваются."
>
	<p class="ub-small widgets-note">
		Каждая ячейка — отдельное состояние композиции. Подписи фиксируют реальный source path; данные
		для показа — демонстрационные, реальные обработчики и запросы не подключены.
	</p>

	<!-- 1. Глобальный аудиоплеер -->
	<Specimen
		file="src/lib/widgets/audio-player/ui/GlobalPlayer.svelte → ui/player/*.svelte"
		provenance="mock"
		note="Root · ControlBar · ControlGroup · shared Button · статичный seek (буфер/прогресс/метки); inert"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="playing" provenance="mock">
				<div class="widgets-cell widgets-cell--player"><PlayerCase state="playing" /></div>
			</StateCell>
			<StateCell state="buffering" provenance="mock">
				<div class="widgets-cell widgets-cell--player"><PlayerCase state="buffering" /></div>
			</StateCell>
			<StateCell state="paused" provenance="mock">
				<div class="widgets-cell widgets-cell--player"><PlayerCase state="paused" /></div>
			</StateCell>
			<StateCell state="error" provenance="mock">
				<div class="widgets-cell widgets-cell--player"><PlayerCase state="error" /></div>
			</StateCell>
			<StateCell state="empty" provenance="mock">
				<div class="widgets-cell widgets-cell--player"><PlayerCase state="empty" /></div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 2. VolumeHeader — шапка тома -->
	<Specimen
		file="src/lib/features/volume/ui/VolumeHeader.svelte"
		provenance="mock"
		note="точная showcase-композиция VolumeHeader: обложка 2:3, статус, статистика, Progress, кнопки"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="default" provenance="mock">
				<div class="widgets-cell widgets-cell--volume"><VolumeHeaderCase state="default" /></div>
			</StateCell>
			<StateCell state="playing" provenance="mock">
				<div class="widgets-cell widgets-cell--volume"><VolumeHeaderCase state="playing" /></div>
			</StateCell>
			<StateCell state="downloaded" provenance="mock">
				<div class="widgets-cell widgets-cell--volume"><VolumeHeaderCase state="downloaded" /></div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--volume"><VolumeHeaderCase state="loading" /></div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 3. Списки глав -->
	<Specimen
		file="features/volume/ui/VolumeChaptersTab.svelte · features/broadcasts/ui/BroadcastChapterPickerDialog.svelte · features/downloads/ui/DownloadChapterRow.svelte"
		breakdownFile="src/lib/features/volume/ui/VolumeChaptersTab.svelte"
		note="смешанный specimen: download-progress/download-done — реальный DownloadChapterRow (real); SelectionCheckbox — реальный, но в board-обвязке; строки глав — по разметке VolumeChaptersTab (mock). Тэг не ставится, provenance — у каждой ячейки"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="default" provenance="mock">
				<div class="widgets-cell widgets-cell--chapter"><ChapterListCase state="default" /></div>
			</StateCell>
			<StateCell state="progress" provenance="mock">
				<div class="widgets-cell widgets-cell--chapter"><ChapterListCase state="progress" /></div>
			</StateCell>
			<StateCell state="done" provenance="mock">
				<div class="widgets-cell widgets-cell--chapter"><ChapterListCase state="done" /></div>
			</StateCell>
			<StateCell state="disabled" provenance="mock">
				<div class="widgets-cell widgets-cell--chapter"><ChapterListCase state="disabled" /></div>
			</StateCell>
			<StateCell state="selected" provenance="mock">
				<div class="widgets-cell widgets-cell--chapter"><ChapterListCase state="selected" /></div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--chapter"><ChapterListCase state="loading" /></div>
			</StateCell>
			<StateCell state="download-progress" provenance="real">
				<div class="widgets-cell widgets-cell--chapter">
					<ChapterListCase state="download-progress" />
				</div>
			</StateCell>
			<StateCell state="download-done" provenance="real">
				<div class="widgets-cell widgets-cell--chapter">
					<ChapterListCase state="download-done" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 4. Баннер подписки -->
	<Specimen
		file="src/lib/features/subscription/ui/SubscriptionPage.svelte"
		provenance="mock"
		note="Card/Badge/Button + статусные строки SubscriptionPage; состояния active/expiring/expired — демо-данные"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="active" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="active" /></div>
			</StateCell>
			<StateCell state="expiring" provenance="mock">
				<div class="widgets-cell widgets-cell--sub">
					<SubscriptionStatusCard state="expiring" />
				</div>
			</StateCell>
			<StateCell state="expired" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="expired" /></div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="loading" /></div>
			</StateCell>
			<StateCell state="error" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="error" /></div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 5. График активности -->
	<Specimen
		file="src/lib/features/admin/ui/analytics/AdminAnalyticsPage.svelte"
		provenance="mock"
		note="Card/BarChart3 · 30 столбиков · активный день · Skeleton-загрузка и empty"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="data" provenance="mock">
				<div class="widgets-cell widgets-cell--activity">
					<AnalyticsActivityCard state="data" />
				</div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--activity">
					<AnalyticsActivityCard state="loading" />
				</div>
			</StateCell>
			<StateCell state="empty" provenance="mock">
				<div class="widgets-cell widgets-cell--activity">
					<AnalyticsActivityCard state="empty" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 6. Рейтинг слушателей -->
	<Specimen
		file="src/lib/features/admin/ui/analytics/AdminAnalyticsPage.svelte → рейтинг слушателей"
		provenance="mock"
		note="Card/Badge/UserAvatar/Progress; топ по времени прослушивания · Skeleton-загрузка"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="data" provenance="mock">
				<div class="widgets-cell widgets-cell--rating"><AnalyticsRatingCard state="data" /></div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--rating"><AnalyticsRatingCard state="loading" /></div>
			</StateCell>
		</div>
	</Specimen>
</BoardSection>

<style>
	.widgets-note {
		max-width: 820px;
		margin-top: -28px;
	}
	.widgets-grid {
		max-width: 2150px;
	}
	.widgets-cell {
		min-width: 0;
	}
	.widgets-cell--player {
		width: 1040px;
	}
	.widgets-cell--volume {
		width: 960px;
	}
	.widgets-cell--chapter {
		width: 600px;
	}
	.widgets-cell--sub {
		width: 900px;
	}
	.widgets-cell--activity {
		width: 960px;
	}
	.widgets-cell--rating {
		width: 620px;
	}
</style>
