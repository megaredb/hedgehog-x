<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		ChapterMainFields,
		ChapterAudioPanel,
		ChapterArchiveSection,
		ChapterStudioPlayer,
		ChapterMomentRow
	} from '$lib/features/admin/ui/content/chapter-parts';
	import type {
		AdminArchiveTrack,
		AdminAudioVersion,
		AdminChapter,
		AdminChapterMoment,
		AdminChapterOption,
		AdminIllustration
	} from '$lib/features/admin/ui/content/types';

	const noop = () => {};

	// Demo props (mock data): the components are real, page data is replaced with fixtures.
	const demoChapter: AdminChapter = {
		id: 'admin-content-chapter-demo-12',
		volumeId: 'admin-content-volume-demo',
		chapterNumber: 12,
		parentChapterId: null,
		partOrder: null,
		title: 'Глава 12. Последний маяк',
		audioUrl: '/demo/audio/admin-content-chapter-demo.mp3',
		audioSizeBytes: 33_554_432,
		durationSeconds: 754,
		telegramPostUrl: 'https://t.me/hedgehog_demo/42',
		published: true,
		createdAt: '2026-01-12T10:00:00Z',
		updatedAt: null
	};

	const parentOptions: AdminChapterOption[] = [
		{
			id: 'admin-content-parent-demo-11',
			chapterNumber: 11,
			title: 'Старый мост',
			durationSeconds: 690,
			parentChapterId: null
		},
		{
			id: 'admin-content-parent-demo-13',
			chapterNumber: 13,
			title: 'Ночные огни',
			durationSeconds: 820,
			parentChapterId: null
		}
	];

	let newNumber = $state(1);
	let newTitle = $state('');
	let newParentId = $state('');
	let newPartOrder = $state(1);
	let newPublished = $state(false);

	let partNumber = $state(12);
	let partTitle = $state('Часть 2. Последний маяк');
	let partParentId = $state('admin-content-parent-demo-11');
	let partOrder = $state(2);
	let partPublished = $state(true);

	let selectedAudioUrl = $state('/demo/audio/admin-content-chapter-demo.mp3');
	let selectedAudioDuration = $state(754);
	let selectedAudioSize = $state(33_554_432);
	let emptyAudioUrl = $state('');
	let emptyAudioDuration = $state(0);
	let emptyAudioSize = $state<number | null>(null);

	const demoVersions: AdminAudioVersion[] = [
		{ id: 'default', label: 'Основная', description: null, sortOrder: 0 },
		{ id: 'anna', label: 'Анна', description: null, sortOrder: 1 },
		{ id: 'old', label: 'Старая версия', description: null, sortOrder: 2 }
	];

	const archiveTracks: AdminArchiveTrack[] = [
		{
			id: 'admin-content-archive-demo-1',
			chapterId: demoChapter.id,
			versionId: 'anna',
			title: 'Глава 12. Альтернативная озвучка',
			audioUrl: '/demo/audio/admin-content-chapter-demo-anna.mp3',
			audioSizeBytes: 30_000_000,
			durationSeconds: 760,
			telegramPostUrl: null,
			chapterStart: 12,
			chapterEnd: 12,
			createdAt: '2026-01-10T09:00:00Z',
			chapterNumber: 12,
			chapterTitle: demoChapter.title,
			chapterAudioUrl: demoChapter.audioUrl
		},
		{
			id: 'admin-content-archive-demo-2',
			chapterId: demoChapter.id,
			versionId: 'old',
			title: 'Главы 10–12. Сборник',
			audioUrl: demoChapter.audioUrl,
			audioSizeBytes: null,
			durationSeconds: 2100,
			telegramPostUrl: 'https://t.me/hedgehog_demo/30',
			chapterStart: 10,
			chapterEnd: 12,
			createdAt: null,
			chapterNumber: 12,
			chapterTitle: demoChapter.title,
			chapterAudioUrl: demoChapter.audioUrl
		}
	];

	const demoIllustrations: AdminIllustration[] = [
		{
			id: 'admin-content-illustration-demo-1',
			volumeId: 'admin-content-volume-demo',
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: 'Мост через реку',
			sortOrder: 1,
			createdAt: null,
			updatedAt: null
		},
		{
			id: 'admin-content-illustration-demo-2',
			volumeId: 'admin-content-volume-demo',
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: null,
			sortOrder: 2,
			createdAt: null,
			updatedAt: null
		}
	];

	const demoMoments: AdminChapterMoment[] = [
		{
			id: 'admin-content-moment-demo-1',
			chapterId: demoChapter.id,
			versionId: 'default',
			title: 'Встреча у реки',
			timestampSeconds: 122,
			illustrationId: null,
			sortOrder: 0
		},
		{
			id: 'admin-content-moment-demo-2',
			chapterId: demoChapter.id,
			versionId: 'default',
			title: 'Мост через реку',
			timestampSeconds: 388,
			illustrationId: 'admin-content-illustration-demo-1',
			sortOrder: 1
		},
		{
			id: 'admin-content-moment-demo-3',
			chapterId: demoChapter.id,
			versionId: 'default',
			title: 'Финал главы',
			timestampSeconds: 700,
			illustrationId: null,
			sortOrder: 2
		}
	];

	let playerTime = $state(122);
	let playerDuration = $state(1122.72);
	let playerEmptyTime = $state(0);
	let playerEmptyDuration = $state(1122.72);

	const rowMoment: AdminChapterMoment = {
		id: 'admin-content-moment-row-demo-1',
		chapterId: demoChapter.id,
		versionId: 'default',
		title: 'Встреча у реки',
		timestampSeconds: 122,
		illustrationId: demoIllustrations[0].id,
		sortOrder: 0
	};
	const rowNoIllMoment: AdminChapterMoment = {
		id: 'admin-content-moment-row-demo-2',
		chapterId: demoChapter.id,
		versionId: 'default',
		title: 'Финал главы',
		timestampSeconds: 700,
		illustrationId: null,
		sortOrder: 1
	};

	let rowTitle = $state('Встреча у реки');
	let rowTime = $state(122);
	let rowIllustration = $state('admin-content-illustration-demo-1');
	let rowNoIllTitle = $state('Финал главы');
	let rowNoIllTime = $state(700);
	let rowNoIllIllustration = $state('');
</script>

<Specimen
	file="src/lib/features/admin/ui/content/chapter-parts/ChapterMainFields.svelte"
	provenance="real"
	note="w23 admin-content-chapter: номер, название, ссылка Telegram, родительская глава, порядок части и публикация. demo-props: пустая новая глава и заполненная часть, bindable state локальный (mock данные)."
>
	<div class="ub-state-grid">
		<StateCell state="fields · новая глава" provenance="real">
			<div class="w-[720px] max-w-full">
				<ChapterMainFields
					bind:chapterNumber={newNumber}
					bind:title={newTitle}
					telegramPostUrl=""
					{parentOptions}
					bind:parentChapterId={newParentId}
					bind:partOrder={newPartOrder}
					bind:published={newPublished}
				/>
			</div>
		</StateCell>
		<StateCell state="fields · часть большой главы" provenance="real">
			<div class="w-[720px] max-w-full">
				<ChapterMainFields
					bind:chapterNumber={partNumber}
					bind:title={partTitle}
					telegramPostUrl="https://t.me/hedgehog_demo/42"
					{parentOptions}
					bind:parentChapterId={partParentId}
					bind:partOrder
					bind:published={partPublished}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/chapter-parts/ChapterAudioPanel.svelte"
	provenance="real"
	note="w23 admin-content-chapter: текущая озвучка (превью, длительность, размер, пересчёт, выбор/замена в R2, удаление). demo-props: выбранный файл и пустое state с aria-invalid; onnotify no-op."
>
	<div class="ub-state-grid">
		<StateCell state="audio · выбран · 12:34 · 32.0 МБ" provenance="real">
			<div class="w-[720px] max-w-full">
				<ChapterAudioPanel
					bind:audioUrl={selectedAudioUrl}
					bind:durationSeconds={selectedAudioDuration}
					bind:audioSizeBytes={selectedAudioSize}
					onnotify={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="audio · пусто · aria-invalid при ошибке" provenance="real">
			<div class="w-[720px] max-w-full">
				<div id="chapter-save-error" class="sr-only">Не удалось сохранить главу</div>
				<ChapterAudioPanel
					bind:audioUrl={emptyAudioUrl}
					bind:durationSeconds={emptyAudioDuration}
					bind:audioSizeBytes={emptyAudioSize}
					invalid={true}
					onnotify={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/chapter-parts/ChapterArchiveSection.svelte"
	provenance="real"
	note="w23 admin-content-chapter: архивные версии — заголовок со счётчиком, строки ChapterArchiveTrack (бейджи «объединённый»/«ссылка на текущий», promote/delete confirm, Telegram) и ChapterArchiveAddForm. demo-props: 2 трека и пустой архив; onToast no-op."
>
	<div class="ub-state-grid">
		<StateCell state="archive · 2 версии + badges" provenance="real">
			<div class="w-[760px] max-w-full">
				<ChapterArchiveSection
					chapter={demoChapter}
					tracks={archiveTracks}
					audioVersions={demoVersions}
					onToast={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="archive · пусто" provenance="real">
			<div class="w-[760px] max-w-full">
				<ChapterArchiveSection
					chapter={demoChapter}
					tracks={[]}
					audioVersions={demoVersions}
					onToast={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/chapter-parts/ChapterStudioPlayer.svelte"
	provenance="real"
	note="w23 admin-content-chapter: встроенный плеер студии (audio, ±5с, play/pause, скорость, время) + ChapterTimelineBar с маркерами моментов/иллюстраций из chapter-timeline.ts. demo-props: src=/audio/sample.mp3, 3 маркера, playhead 2:02; onready не задан."
>
	<div class="ub-state-grid">
		<StateCell state="player · 3 маркера · playhead 2:02" provenance="real">
			<div class="w-[760px] space-y-3 rounded-xl border border-border/60 bg-card p-4">
				<ChapterStudioPlayer
					src="/audio/sample.mp3"
					chapterDuration={1122.72}
					moments={demoMoments}
					resetKey="admin-content-chapter-demo-12:default"
					bind:currentTime={playerTime}
					bind:effectiveDuration={playerDuration}
				/>
			</div>
		</StateCell>
		<StateCell state="player · без моментов" provenance="real">
			<div class="w-[760px] space-y-3 rounded-xl border border-border/60 bg-card p-4">
				<ChapterStudioPlayer
					src="/audio/sample.mp3"
					chapterDuration={1122.72}
					moments={[]}
					resetKey="admin-content-chapter-demo-12:default-empty"
					bind:currentTime={playerEmptyTime}
					bind:effectiveDuration={playerEmptyDuration}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/chapter-parts/ChapterMomentRow.svelte"
	provenance="real"
	note="w23 admin-content-chapter: редактор момента — ссылка-таймкод, миниатюра иллюстрации, title, TimecodeInput, select иллюстрации, save/delete. demo-props: с привязанной иллюстрацией и без; drafts в локальном state, onToast/onSeek/onDelete no-op."
>
	<div class="ub-state-grid">
		<StateCell state="moment · иллюстрация привязана · 2:02" provenance="real">
			<div class="w-[760px] max-w-full">
				<ChapterMomentRow
					moment={rowMoment}
					illustration={demoIllustrations[0]}
					illustrations={demoIllustrations}
					effectiveDuration={1122.72}
					titleDraft={rowTitle}
					timeDraft={rowTime}
					illustrationDraft={rowIllustration}
					onTitleInput={(value) => (rowTitle = value)}
					onTimeChange={(value) => (rowTime = value)}
					onIllustrationChange={(value) => (rowIllustration = value)}
					onSeek={noop}
					onDelete={noop}
					onToast={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="moment · без иллюстрации · 11:40" provenance="real">
			<div class="w-[760px] max-w-full">
				<ChapterMomentRow
					moment={rowNoIllMoment}
					illustrations={demoIllustrations}
					effectiveDuration={1122.72}
					titleDraft={rowNoIllTitle}
					timeDraft={rowNoIllTime}
					illustrationDraft={rowNoIllIllustration}
					onTitleInput={(value) => (rowNoIllTitle = value)}
					onTimeChange={(value) => (rowNoIllTime = value)}
					onIllustrationChange={(value) => (rowNoIllIllustration = value)}
					onSeek={noop}
					onDelete={noop}
					onToast={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>
