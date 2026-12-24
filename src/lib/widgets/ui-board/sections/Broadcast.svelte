<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import BroadcastCard from '$lib/features/broadcasts/ui/BroadcastCard.svelte';
	import BroadcastCover from '$lib/features/broadcasts/ui/BroadcastCover.svelte';
	import BroadcastProgressRing from '$lib/features/broadcasts/ui/BroadcastProgressRing.svelte';
	import BroadcastAccessGate from '$lib/features/broadcasts/ui/BroadcastAccessGate.svelte';
	import BroadcastReplayOfflinePanel from '$lib/features/broadcasts/ui/BroadcastReplayOfflinePanel.svelte';
	import BroadcastProgramPanel from '$lib/features/broadcasts/ui/BroadcastProgramPanel.svelte';
	import BroadcastProgramTab from '$lib/features/broadcasts/ui/BroadcastProgramTab.svelte';
	import BroadcastOwnerActions from '$lib/features/broadcasts/ui/BroadcastOwnerActions.svelte';
	import BroadcastDonationMethods from '$lib/features/broadcasts/ui/BroadcastDonationMethods.svelte';
	import BroadcastCollapsedControls from '$lib/features/broadcasts/ui/BroadcastCollapsedControls.svelte';
	import BroadcastStickerMedia from '$lib/features/broadcasts/ui/BroadcastStickerMedia.svelte';
	import LiveBars from '$lib/features/broadcasts/ui/LiveBars.svelte';
	import DetailPartsCases from './broadcast-parts/DetailPartsCases.svelte';
	import ProgramPartCases from './broadcast-parts/ProgramPartCases.svelte';
	import BroadcastForm from '$lib/features/broadcasts/ui/BroadcastForm.svelte';
	import BroadcastsListPage from '$lib/features/broadcasts/ui/BroadcastsListPage.svelte';
	import { getBroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import InfoCase from './broadcast-parts/InfoCase.svelte';
	import ReplayPauseCase from './broadcast-parts/ReplayPauseCase.svelte';
	import DesktopTabsCase from './broadcast-parts/DesktopTabsCase.svelte';
	import MobileTabsCase from './broadcast-parts/MobileTabsCase.svelte';
	import LandscapeTabsCase from './broadcast-parts/LandscapeTabsCase.svelte';
	import {
		accessGateData,
		broadcastSupport,
		cardLive,
		cardReplay,
		cardReplayCommunity,
		cardScheduled,
		demoLibrary,
		editingBroadcast,
		emptySupport,
		formCoverOptions,
		listPageData,
		livePlaylist,
		liveSegments,
		offlineFor,
		replayPlaylist,
		replaySegments,
		type OfflineCase
	} from './broadcast-parts/data';

	// The same real helper the player uses for per-chapter listen progress.
	const liveProgress = getBroadcastProgramListenProgress(livePlaylist, liveSegments, {
		currentItemId: 'demo-item-1',
		currentAudioSeconds: 900
	});
	const replayProgress = getBroadcastProgramListenProgress(replayPlaylist, replaySegments);
	const emptyProgress = getBroadcastProgramListenProgress([], []);

	const coverTones = ['live', 'scheduled', 'replay'] as const;

	const offlineStates: Array<{ state: OfflineCase; label: string }> = [
		{ state: 'idle', label: 'idle · можно скачать' },
		{ state: 'queued', label: 'queued' },
		{ state: 'downloading', label: 'downloading · 42%' },
		{ state: 'downloaded', label: 'downloaded · готов' },
		{ state: 'stale', label: 'stale · обновить' },
		{ state: 'busy', label: 'downloaded · busy' },
		{ state: 'error', label: 'error · соединение' },
		{ state: 'snapshot-only', label: 'snapshot без download' }
	];
</script>

<BoardSection
	id="level-broadcast"
	index="10"
	title="broadcast — эфир, повтор, доступ"
	subtitle="Живые broadcast/replay-виджеты из features/broadcasts/ui: карточки, обложки, доступ по подписке, программа эфира, вкладки, инфо-панель ведущего, офлайн-повтор и формы. Каждый Specimen импортирует настоящий production-компонент; данные и состояния — board-моки."
>
	<p class="broadcast-note">
		<strong>Provenance.</strong> <code>real</code> — настоящий компонент смонтирован as-is с
		валидными пропсами (данные демонстрационные, но типы и helper'ы реальные:
		<code>getBroadcastProgramListenProgress</code>). <code>forced</code> — реальный компонент, у
		которого базовый <code>hidden</code>/breakpoint-<code>display</code> принудительно включён
		board-обёрткой (<code>bc-force-flex</code> или CSS варианта вкладок), иначе на широкой доске он
		бы не рисовался. <code>mock</code> — board-helper инжектит состояние в глобальный стор (<code
			>audioStore.replayGap</code
		>
		для pause-prompt). Никакие production-обработчики не подключены: колбэки — no-op или локальный
		<code>$state</code>
		обёртки; формы и страница списка обёрнуты в <code>inert</code>, чтобы не отправить POST на
		dev-маршрут.
	</p>

	<!-- 1. BroadcastCard -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastCard.svelte"
		provenance="real"
		note="live · scheduled (community, showOwnerActions) · replay (named version) · replay community; реальные BroadcastCover и BroadcastOwnerActions внутри"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="live · official" provenance="real">
				<div class="bc-card-cell"><BroadcastCard broadcast={cardLive} tone="live" /></div>
			</StateCell>
			<StateCell state="scheduled · community · owner" provenance="real">
				<div class="bc-card-cell">
					<BroadcastCard broadcast={cardScheduled} tone="scheduled" showOwnerActions />
				</div>
			</StateCell>
			<StateCell state="replay · named version" provenance="real">
				<div class="bc-card-cell"><BroadcastCard broadcast={cardReplay} tone="replay" /></div>
			</StateCell>
			<StateCell state="replay · community" provenance="real">
				<div class="bc-card-cell">
					<BroadcastCard broadcast={cardReplayCommunity} tone="replay" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 2. BroadcastCover -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastCover.svelte"
		provenance="real"
		note="fallback-градиенты live / scheduled / replay без src + реальное изображение; aspect-video задаёт обёртка"
	>
		<div class="ub-state-grid broadcast-grid">
			{#each coverTones as tone (tone)}
				<StateCell state={`tone=${tone} · no src`} provenance="real">
					<div class="group relative aspect-video w-56 overflow-hidden rounded-2xl bg-muted">
						<BroadcastCover src={null} alt={`Обложка трансляции · ${tone}`} {tone} />
					</div>
				</StateCell>
			{/each}
			<StateCell state="src=/logo.webp" provenance="real">
				<div class="group relative aspect-video w-56 overflow-hidden rounded-2xl bg-muted">
					<BroadcastCover src="/logo.webp" alt="Логотип HEDGEHOG.INC" tone="replay" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 3. BroadcastProgressRing -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastProgressRing.svelte"
		provenance="real"
		note="sm/lg × 0 / 42 / 100% + heard=false (пунктирное кольцо без conic-gradient)"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="sm · 0%" provenance="real"
				><BroadcastProgressRing percent={0} size="sm" /></StateCell
			>
			<StateCell state="sm · 42%" provenance="real"
				><BroadcastProgressRing percent={42} size="sm" /></StateCell
			>
			<StateCell state="sm · 100%" provenance="real"
				><BroadcastProgressRing percent={100} size="sm" /></StateCell
			>
			<StateCell state="sm · heard=false" provenance="real">
				<BroadcastProgressRing percent={42} size="sm" heard={false} />
			</StateCell>
			<StateCell state="lg · 0%" provenance="real"
				><BroadcastProgressRing percent={0} size="lg" /></StateCell
			>
			<StateCell state="lg · 42%" provenance="real"
				><BroadcastProgressRing percent={42} size="lg" /></StateCell
			>
			<StateCell state="lg · 100%" provenance="real">
				<BroadcastProgressRing percent={100} size="lg" />
			</StateCell>
			<StateCell state="lg · heard=false" provenance="real">
				<BroadcastProgressRing percent={42} size="lg" heard={false} />
			</StateCell>
		</div>
	</Specimen>

	<!-- 4. LiveBars -->
	<Specimen
		file="src/lib/features/broadcasts/ui/LiveBars.svelte"
		provenance="real"
		note="tone red/light × size md/xs; пульсация настоящая; light-тон показан на тёмной плашке"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="red · md" provenance="real">
				<div class="bc-bars"><LiveBars tone="red" size="md" /></div>
			</StateCell>
			<StateCell state="red · xs" provenance="real">
				<div class="bc-bars"><LiveBars tone="red" size="xs" /></div>
			</StateCell>
			<StateCell state="light · md" provenance="real">
				<div class="bc-bars bc-bars--dark"><LiveBars tone="light" size="md" /></div>
			</StateCell>
			<StateCell state="light · xs" provenance="real">
				<div class="bc-bars bc-bars--dark"><LiveBars tone="light" size="xs" /></div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 5. BroadcastAccessGate -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastAccessGate.svelte"
		provenance="real"
		note="mode auth/subscribe × kind live/published; реальные ссылки /auth?from= и /subscription; тёмная поверхность как на детальной странице"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="auth · live" provenance="real">
				<div class="bc-gate-cell">
					<BroadcastAccessGate mode="auth" broadcast={accessGateData} kind="live" />
				</div>
			</StateCell>
			<StateCell state="auth · published" provenance="real">
				<div class="bc-gate-cell">
					<BroadcastAccessGate mode="auth" broadcast={accessGateData} kind="published" />
				</div>
			</StateCell>
			<StateCell state="subscribe · live" provenance="real">
				<div class="bc-gate-cell">
					<BroadcastAccessGate mode="subscribe" broadcast={accessGateData} kind="live" />
				</div>
			</StateCell>
			<StateCell state="subscribe · published" provenance="real">
				<div class="bc-gate-cell">
					<BroadcastAccessGate mode="subscribe" broadcast={accessGateData} kind="published" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 6. BroadcastReplayOfflinePanel -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastReplayOfflinePanel.svelte"
		provenance="real"
		note="kind=published; offline-объекты собраны board-helper'ом offlineFor() по реальному типу BroadcastReplayOfflineUi; 8 состояний"
	>
		<div class="ub-state-grid broadcast-grid">
			{#each offlineStates as item (item.state)}
				<StateCell state={item.label} provenance="real">
					<div class="bc-offline-cell">
						<BroadcastReplayOfflinePanel kind="published" offline={offlineFor(item.state)} />
					</div>
				</StateCell>
			{/each}
		</div>
	</Specimen>

	<!-- 7. BroadcastReplayPausePrompt -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastReplayPausePrompt.svelte"
		provenance="mock"
		note="у компонента нет пропсов: читает audioStore.replayGap. ReplayPauseCase после onMount кладёт демо-gap (18 c) и возвращает прежнее значение при unmount — без реального проигрывания состояние недоступно"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="replay-gap · 18s" provenance="mock">
				<ReplayPauseCase remainingSeconds={18} />
			</StateCell>
		</div>
	</Specimen>

	<!-- 8. BroadcastProgramPanel -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastProgramPanel.svelte"
		provenance="real"
		note="live listener, published replay (проценты из реального getBroadcastProgramListenProgress), scheduled empty. canEdit/canSwitch — в ProgramTab"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="live · listener" provenance="real">
				<div class="bc-program-cell">
					<BroadcastProgramPanel
						items={livePlaylist}
						currentItemId="demo-item-1"
						kind="live"
						progress={liveProgress}
					/>
				</div>
			</StateCell>
			<StateCell state="replay · progress" provenance="real">
				<div class="bc-program-cell">
					<BroadcastProgramPanel
						items={replayPlaylist}
						currentItemId="demo-item-2"
						kind="published"
						progress={replayProgress}
					/>
				</div>
			</StateCell>
			<StateCell state="scheduled · empty program" provenance="real">
				<div class="bc-program-cell">
					<BroadcastProgramPanel
						items={[]}
						currentItemId={null}
						kind="scheduled"
						progress={emptyProgress}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 9. BroadcastProgramTab -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastProgramTab.svelte"
		provenance="forced"
		note="Композиция вкладки «Программа»: базовый hidden принудительно включён классом bc-force-flex (display:flex !important); live host с canEdit/canSwitch/library и открываемым пикером глав + replay listener"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="live · host · canEdit+canSwitch" provenance="forced">
				<div class="bc-panel-frame">
					<BroadcastProgramTab
						kind="live"
						listeners={128}
						programItems={livePlaylist}
						programSegments={liveSegments}
						programLibrary={demoLibrary}
						programCanEdit
						programCanSwitch
						programCurrentItemId="demo-item-1"
						programDurationSeconds={5400}
						programElapsedSeconds={1800}
						programCurrentAudioSeconds={900}
						className="bc-force-flex"
						onSwitchProgramItem={() => {}}
						onAddProgramItems={() => {}}
						onRemoveProgramItem={() => {}}
						onReorderProgramItems={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="replay · listener" provenance="forced">
				<div class="bc-panel-frame">
					<BroadcastProgramTab
						kind="published"
						listeners={0}
						programItems={replayPlaylist}
						programSegments={replaySegments}
						programCurrentItemId="demo-item-2"
						programDurationSeconds={5520}
						programElapsedSeconds={0}
						className="bc-force-flex"
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 10. BroadcastDesktopTabs -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastDesktopTabs.svelte"
		provenance="real"
		note="Настоящие TabBar-табы и кнопки: listener chat, host program (canManage + «Завершить»), host bookmarks; клик переключает локальный $state"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="listener · chat" provenance="real">
				<DesktopTabsCase initial="chat" />
			</StateCell>
			<StateCell state="host · program · canManage" provenance="real">
				<DesktopTabsCase initial="program" isHost canManage kind="live" />
			</StateCell>
			<StateCell state="host · bookmarks" provenance="real">
				<DesktopTabsCase initial="bookmarks" isHost kind="published" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 11. BroadcastMobileTabs -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastMobileTabs.svelte"
		provenance="forced"
		note="portrait:flex скрыт медиазапросом на десктопной доске: board-обёртка возвращает display:flex и задаёт position:relative/height; listener overview и host bookmarks"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="listener · overview" provenance="forced">
				<MobileTabsCase initial="overview" />
			</StateCell>
			<StateCell state="host · bookmarks" provenance="forced">
				<MobileTabsCase initial="bookmarks" isHost />
			</StateCell>
		</div>
	</Specimen>

	<!-- 12. BroadcastLandscapeTabs -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastLandscapeTabs.svelte"
		provenance="forced"
		note="max-lg:landscape:flex скрыт медиазапросом на десктопной доске: board-обёртка возвращает display:flex; host program и listener donate"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="host · program" provenance="forced">
				<LandscapeTabsCase initial="program" isHost />
			</StateCell>
			<StateCell state="listener · donate" provenance="forced">
				<LandscapeTabsCase initial="donate" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 13. BroadcastInfoPanel -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastInfoPanel.svelte"
		provenance="forced"
		note="Базовый hidden включён классом bc-force-flex. live listener · live host (canManage+canModerateChat, slow mode, muted users, end) · scheduled host (autoStart) · replay (skip pauses + offline ready внутри). Переключатели обновляют локальный $state обёртки"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="live · listener" provenance="forced">
				<div class="bc-panel-frame bc-panel-frame--info"><InfoCase variant="listener" /></div>
			</StateCell>
			<StateCell state="live · host · manage+moderate" provenance="forced">
				<div class="bc-panel-frame bc-panel-frame--info"><InfoCase variant="host" /></div>
			</StateCell>
			<StateCell state="scheduled · host · autoStart" provenance="forced">
				<div class="bc-panel-frame bc-panel-frame--info"><InfoCase variant="scheduled" /></div>
			</StateCell>
			<StateCell state="replay · listener · offline" provenance="forced">
				<div class="bc-panel-frame bc-panel-frame--info"><InfoCase variant="replay" /></div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 14. BroadcastOwnerActions -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastOwnerActions.svelte"
		provenance="real"
		note="scheduled → «Начать» + редактировать + удалить; live → «Завершить» + удалить; ended → только удалить. ConfirmModal внутри закрыт до клика"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="scheduled" provenance="real">
				<div class="bc-owner-cell">
					<BroadcastOwnerActions
						broadcast={{ id: 'demo-owner-scheduled', startedAt: null, endedAt: null }}
					/>
				</div>
			</StateCell>
			<StateCell state="live" provenance="real">
				<div class="bc-owner-cell">
					<BroadcastOwnerActions
						broadcast={{
							id: 'demo-owner-live',
							startedAt: '2026-12-24T18:00:00.000Z',
							endedAt: null
						}}
					/>
				</div>
			</StateCell>
			<StateCell state="ended · replay" provenance="real">
				<div class="bc-owner-cell">
					<BroadcastOwnerActions
						broadcast={{
							id: 'demo-owner-ended',
							startedAt: '2026-12-20T16:00:00.000Z',
							endedAt: '2026-12-20T17:32:00.000Z'
						}}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 15. BroadcastDonationMethods -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastDonationMethods.svelte"
		provenance="real"
		note="compact SupportBlock с broadcast-фильтрами: Boosty + банковская карта + TON-кошелёк; второй — все методы выключены → «Реквизиты скоро»"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="methods · boosty+card+wallet" provenance="real">
				<div class="bc-donation-cell">
					<BroadcastDonationMethods support={broadcastSupport} />
				</div>
			</StateCell>
			<StateCell state="no methods" provenance="real">
				<div class="bc-donation-cell">
					<BroadcastDonationMethods support={emptySupport} />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 16. BroadcastCollapsedControls -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastCollapsedControls.svelte"
		provenance="real"
		note="Плавающие кнопки при свёрнутом чате (absolute right/top внутри тёмной сцены): expanded=false и expanded=true"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="collapsed · expand" provenance="real">
				<div class="bc-collapsed-cell">
					<BroadcastCollapsedControls
						isExpanded={false}
						onToggleExpanded={() => {}}
						onShowChat={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="expanded · collapse" provenance="real">
				<div class="bc-collapsed-cell">
					<BroadcastCollapsedControls
						isExpanded={true}
						onToggleExpanded={() => {}}
						onShowChat={() => {}}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 17. BroadcastStickerMedia -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastStickerMedia.svelte"
		provenance="real"
		note="все три реальные ветки: webp → <img>, webm → <video>, tgs → gzip-Lottie (статический демо-ассет /sticker-demo.tgs)"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="webp · default h-28 w-28" provenance="real">
				<div class="bc-sticker-cell">
					<BroadcastStickerMedia
						mediaUrl="/logo-full.webp"
						mediaType="webp"
						alt="Стикер HEDGEHOG.INC"
					/>
				</div>
			</StateCell>
			<StateCell state="webp · custom class h-16 w-16" provenance="real">
				<div class="bc-sticker-cell">
					<BroadcastStickerMedia
						mediaUrl="/img/overlord.webp"
						mediaType="webp"
						alt="Обложка «Повелитель»"
						class="h-16 w-28 rounded-lg object-contain"
					/>
				</div>
			</StateCell>
			<StateCell state="webm · видео-стикер" provenance="real">
				<div class="bc-sticker-cell">
					<BroadcastStickerMedia
						mediaUrl="/video/mushoku_tensei.webm"
						mediaType="webm"
						alt="Видео-стикер"
					/>
				</div>
			</StateCell>
			<StateCell state="tgs · gzip-Lottie" provenance="real">
				<div class="bc-sticker-cell">
					<BroadcastStickerMedia mediaUrl="/sticker-demo.tgs" mediaType="tgs" alt="TGS-стикер" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 18. BroadcastForm -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastForm.svelte"
		provenance="real"
		note="editing-режим: реальный BroadcastPlaylistEditor с demoLibrary, DateTimePicker, CoverDropzone + CoverGallery, чекбоксы, ошибки/лимиты. Обёртка inert — submit не уйдёт с /dev/ui-board"
	>
		<div class="bc-form-cell" inert>
			<BroadcastForm
				library={demoLibrary}
				editing={editingBroadcast}
				coverOptions={formCoverOptions}
				coverUploadsEnabled={true}
			/>
		</div>
	</Specimen>

	<!-- 19. BroadcastsListPage -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastsListPage.svelte"
		provenance="real"
		note="Полная страница списка с demo-данными (isAuthenticated, canHost): hero+счётчики, scope-фильтры, поиск, секции live/scheduled/replays с реальными BroadcastCard. Обёртка inert — переходы/поиск не уводят с доски. Page-level <svelte:head> компонента добавляет title/meta «Трансляции» в документ доски"
	>
		<div class="bc-list-cell" inert>
			<BroadcastsListPage data={listPageData} />
		</div>
	</Specimen>
	<!-- 20. program-parts: volume / chapter row / summary -->
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastProgramVolume.svelte"
		provenance="real"
		note="Вынесенная секция программы: реальные BroadcastProgramVolume → BroadcastProgramChapterRow → BroadcastProgressRing + BroadcastProgramMoveButton; live demo-программа, progress из getBroadcastProgramListenProgress, reorder-контроллер настоящий (board-данные демо)"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="live · current chapter + reorder" provenance="real">
				<ProgramPartCases part="volume" />
			</StateCell>
			<StateCell state="chapter row · current + next" provenance="real">
				<ProgramPartCases part="row" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 21. BroadcastProgramSummary -->
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastProgramSummary.svelte"
		provenance="real"
		note="Сводка вкладки «Программа»: статус, длительность, прогресс прослушивания; props из board-демо replay-программы"
	>
		<StateCell state="replay · progress" provenance="real">
			<ProgramPartCases part="summary" />
		</StateCell>
	</Specimen>

	<!-- 22. info-parts -->
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastInfoAutoStart.svelte"
		provenance="real"
		note="scheduled autoStart: host-переключатель + listener/статус-бейдж; onSetAutoStart no-op"
	>
		<ProgramPartCases part="autostart" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastInfoModeration.svelte"
		provenance="real"
		note="Модерация чата: Switch чата + CHAT_SLOW_MODE_OPTIONS (10 с selected); колбэки no-op"
	>
		<ProgramPartCases part="moderation" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastInfoMutedUsers.svelte"
		provenance="real"
		note="Секция «Заглушены в чате»: реальные ChatMuteEntry, formatMuteUntil из info-panel-format.ts"
	>
		<ProgramPartCases part="muted" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastInfoParticipants.svelte"
		provenance="real"
		note="Участники эфира: роль/премиум/мьют-меню ведущего (клик раскрывает 5/15/до конца); props — board-демо участники и mutedUsers"
	>
		<ProgramPartCases part="participants" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastBookmarkRow.svelte"
		provenance="real"
		note="Строка закладки: публичная ссылка, скрытая ссылка и закладка без clip; BOOKMARKS/sharedClipFor из broadcast-chat fixtures"
	>
		<ProgramPartCases part="bookmark" />
	</Specimen>

	<!-- 23. stage-parts -->
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastStageScheduled.svelte"
		provenance="real"
		note="scheduled-оверлей сцены: countdown, подпись старта и кнопка ведущего; absolute-позиционирование как в BroadcastStage"
	>
		<ProgramPartCases part="stage-scheduled" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastStageThumbnails.svelte"
		provenance="real"
		note="Нижняя лента миниатюр сцены: реальные ILLUSTRATIONS, выбранная подсвечена; onSelectImage no-op"
	>
		<ProgramPartCases part="stage-thumbnails" />
	</Specimen>

	<!-- 24. detail-parts -->
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastEndedState.svelte"
		provenance="real"
		note="Экран завершённого эфира: обложка (fallback /logo.webp) + центральная плашка; demo-заголовок cardReplay"
	>
		<DetailPartsCases part="ended" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastForcedImageCard.svelte"
		provenance="real"
		note="Плавающая карточка принудительной иллюстрации ведущего: image из chat fixtures, hostName демо"
	>
		<DetailPartsCases part="forced" />
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastDetailChatArea.svelte"
		provenance="real"
		note="Чат-область детальной страницы (пикеры, ChatList, Composer) из вынесенной секции. vm — board-фикстура demo-detail-vm (демо-данные, реальный тип ReturnType<useBroadcastPage>); колбэки no-op"
	>
		<div class="bc-panel-frame"><DetailPartsCases part="chat" /></div>
	</Specimen>
	<Specimen
		file="src/lib/features/broadcasts/ui/program-parts/BroadcastDetailSidebar.svelte"
		provenance="real"
		note="Сайдбар детальной страницы: Desktop/Landscape вкладки, ProgramTab, InfoPanel, ChatArea, bookmarks — та же вынесенная секция. vm — demo-фикстура; listener chat и host program (canManage); колбэки no-op"
	>
		<div class="ub-state-grid broadcast-grid">
			<StateCell state="listener · chat" provenance="real">
				<div class="bc-panel-frame"><DetailPartsCases part="sidebar-listener" /></div>
			</StateCell>
			<StateCell state="host · program" provenance="real">
				<div class="bc-panel-frame"><DetailPartsCases part="sidebar-host" /></div>
			</StateCell>
		</div>
	</Specimen>
</BoardSection>

<style>
	.broadcast-note {
		max-width: 1040px;
		margin-top: -28px;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.broadcast-note code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.broadcast-grid {
		max-width: 2200px;
	}
	/* Real components with a base `hidden` class (tab panels) are shown on the board. */
	:global(.bc-force-flex) {
		display: flex !important;
	}
	.bc-card-cell {
		width: 300px;
		display: flex;
		flex-direction: column;
	}
	.bc-bars {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 56px;
		height: 36px;
		padding: 0 8px;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: var(--card);
	}
	.bc-bars--dark {
		background: #1b1111;
		border-color: #3a2424;
	}
	.bc-gate-cell {
		width: 820px;
		height: 430px;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 18px;
		background: radial-gradient(circle at 30% 20%, #2a1515, #100b0b 70%);
	}
	.bc-offline-cell {
		width: 360px;
		padding: 0 10px 10px;
		border: 1px solid var(--border);
		border-radius: 14px;
		background: var(--card);
	}
	.bc-program-cell {
		width: 430px;
	}
	.bc-panel-frame {
		display: flex;
		flex-direction: column;
		width: 460px;
		height: 640px;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 18px;
		background: var(--card);
	}
	.bc-panel-frame--info {
		height: 620px;
	}
	.bc-owner-cell {
		width: 300px;
		padding: 8px 4px;
		border: 1px solid var(--border);
		border-radius: 12px;
		background: var(--card);
	}
	.bc-donation-cell {
		width: 380px;
		padding: 14px;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--card);
	}
	.bc-collapsed-cell {
		--broadcast-top-offset: 0px;
		position: relative;
		width: 260px;
		height: 120px;
		overflow: hidden;
		border-radius: 16px;
		background: linear-gradient(135deg, #2a1515, #100b0b);
	}
	.bc-sticker-cell,
	.bc-form-cell,
	.bc-list-cell {
		padding: 16px;
		border: 1px solid var(--border);
		border-radius: 18px;
		background: var(--card);
	}
	.bc-sticker-cell {
		width: 200px;
		min-height: 170px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: repeating-conic-gradient(var(--muted) 0% 25%, var(--card) 0% 50%) 50% / 18px 18px;
	}
	.bc-form-cell {
		width: 820px;
		background: var(--background);
	}
	.bc-list-cell {
		width: 1120px;
		padding: 0;
		background: var(--background);
		overflow: hidden;
	}
</style>
