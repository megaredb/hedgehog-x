<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		ChapterActions,
		ChapterListEmpty,
		ChapterListLoading,
		ChapterPlayButton,
		ChapterRow,
		buildChapterRowModel,
		type ChapterAudioVersion,
		type ChapterRowInput,
		type ChapterRowModel
	} from '$lib/features/volume/ui/chapter-parts';
	import type { OfflineChapter, OfflineProgress } from '$lib/features/offline-db';

	const noop = () => {};

	// Демо-props (mock данные): компоненты настоящие, page-состояние заменено фикстурами.
	const chapter: OfflineChapter = {
		id: 'volume-chapters-demo-ch-1',
		volumeId: 'volume-chapters-demo-volume',
		chapterNumber: 1,
		title: 'Глава 1. Тени на воде',
		audioUrl: '/demo/audio/volume-chapters-demo-ch-1.mp3',
		durationSeconds: 1865,
		likesCount: 12
	};

	const versionTrack: ChapterAudioVersion = {
		id: 'volume-chapters-demo-version-1',
		chapterId: chapter.id,
		versionId: 'anna',
		title: 'Глава 1. Тени на воде — Анна',
		audioUrl: '/demo/audio/volume-chapters-demo-ch-1-anna.mp3',
		durationSeconds: 1900,
		audioSizeBytes: 42 * 1024 * 1024,
		chapterStart: 0,
		chapterEnd: 1900
	};

	function saved(progressSeconds: number, isCompleted = false): OfflineProgress {
		return {
			chapterId: chapter.id,
			progressSeconds,
			isCompleted,
			updatedAt: Date.now()
		};
	}

	const baseInput: ChapterRowInput = {
		chapter,
		versionTrack: undefined,
		activeVersionId: 'default',
		partIndex: 0,
		isDefaultVersion: true,
		isPlayable: true,
		saved: undefined,
		liked: false,
		likeCount: 12,
		playback: {
			isCurrent: false,
			isPlaying: false,
			isLoading: false,
			currentTime: 0,
			duration: 0
		}
	};

	function demoRow(overrides: Partial<ChapterRowInput> = {}): ChapterRowModel {
		return buildChapterRowModel({ ...baseInput, ...overrides });
	}

	const playingRow = demoRow({
		partIndex: 2,
		playback: {
			isCurrent: true,
			isPlaying: true,
			isLoading: false,
			currentTime: 502,
			duration: 1865
		}
	});
	const loadingRow = demoRow({
		playback: {
			isCurrent: true,
			isPlaying: false,
			isLoading: true,
			currentTime: 502,
			duration: 1865
		}
	});
	const progressRow = demoRow({ saved: saved(622) });
	const completedRow = demoRow({ saved: saved(1865, true) });
	const noVoiceoverRow = demoRow({
		activeVersionId: 'anna',
		isDefaultVersion: false,
		isPlayable: false,
		partIndex: 2
	});
	const notDownloadedRow = demoRow({ isPlayable: false, saved: saved(120) });
	const likedRow = demoRow({
		liked: true,
		likeCount: 13,
		versionTrack,
		isDefaultVersion: false,
		activeVersionId: 'anna',
		partIndex: 2
	});
</script>

<Specimen
	file="src/lib/features/volume/ui/chapter-parts/ChapterRow.svelte"
	provenance="real"
	note="w20 volume-chapters: строка главы собрана из ChapterPlayButton, ChapterBadges, ChapterProgressFill, ChapterProgressStatus и ChapterActions. demo-props: фикстуры и no-op callbacks (mock данные), audioStore/downloads не подключены."
>
	<div class="ub-state-grid">
		<StateCell state="row · играет · 00:08:22 / 00:31:05" provenance="real">
			<div class="w-[720px] max-w-full">
				<ul class="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card shadow-sm">
					<ChapterRow
						row={playingRow}
						onplay={noop}
						onlike={noop}
						oncomments={noop}
						onrowclick={noop}
						onpointerdown={noop}
						onpointermove={noop}
						onpointerup={noop}
						onpointercancel={noop}
					/>
				</ul>
			</div>
		</StateCell>
		<StateCell state="row · загрузка текущей главы" provenance="real">
			<div class="w-[720px] max-w-full">
				<ul class="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card shadow-sm">
					<ChapterRow
						row={loadingRow}
						onplay={noop}
						onlike={noop}
						oncomments={noop}
						onrowclick={noop}
						onpointerdown={noop}
						onpointermove={noop}
						onpointerup={noop}
						onpointercancel={noop}
					/>
				</ul>
			</div>
		</StateCell>
		<StateCell state="row · прогресс 00:10:22 / 00:31:05" provenance="real">
			<div class="w-[720px] max-w-full">
				<ul class="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card shadow-sm">
					<ChapterRow
						row={progressRow}
						onplay={noop}
						onlike={noop}
						oncomments={noop}
						onrowclick={noop}
						onpointerdown={noop}
						onpointermove={noop}
						onpointerup={noop}
						onpointercancel={noop}
					/>
				</ul>
			</div>
		</StateCell>
		<StateCell state="row · прослушано" provenance="real">
			<div class="w-[720px] max-w-full">
				<ul class="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card shadow-sm">
					<ChapterRow
						row={completedRow}
						onplay={noop}
						onlike={noop}
						oncomments={noop}
						onrowclick={noop}
						onpointerdown={noop}
						onpointermove={noop}
						onpointerup={noop}
						onpointercancel={noop}
					/>
				</ul>
			</div>
		</StateCell>
		<StateCell state="row · нет новой озвучки" provenance="real">
			<div class="w-[720px] max-w-full">
				<ul class="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card shadow-sm">
					<ChapterRow
						row={noVoiceoverRow}
						onplay={noop}
						onlike={noop}
						oncomments={noop}
						onrowclick={noop}
						onpointerdown={noop}
						onpointermove={noop}
						onpointerup={noop}
						onpointercancel={noop}
					/>
				</ul>
			</div>
		</StateCell>
		<StateCell state="row · офлайн · не скачано" provenance="real">
			<div class="w-[720px] max-w-full">
				<ul class="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card shadow-sm">
					<ChapterRow
						row={notDownloadedRow}
						onplay={noop}
						onlike={noop}
						oncomments={noop}
						onrowclick={noop}
						onpointerdown={noop}
						onpointermove={noop}
						onpointerup={noop}
						onpointercancel={noop}
					/>
				</ul>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/chapter-parts/ChapterPlayButton.svelte"
	provenance="real"
	note="w20 volume-chapters: круглая кнопка play/pause/loading вынесена из строки. demo-props: номер/название главы и флаги (mock данные), onplay no-op."
>
	<div class="ub-state-grid">
		<StateCell state="play · доступна · idle" provenance="real">
			<ChapterPlayButton
				chapterNumber={1}
				chapterTitle={chapter.title}
				isAvailable={true}
				isPlayable={true}
				isCurrent={false}
				isPlaying={false}
				isLoading={false}
				onplay={noop}
			/>
		</StateCell>
		<StateCell state="play · current · playing" provenance="real">
			<ChapterPlayButton
				chapterNumber={1}
				chapterTitle={chapter.title}
				isAvailable={true}
				isPlayable={true}
				isCurrent={true}
				isPlaying={true}
				isLoading={false}
				onplay={noop}
			/>
		</StateCell>
		<StateCell state="play · current · loading" provenance="real">
			<ChapterPlayButton
				chapterNumber={1}
				chapterTitle={chapter.title}
				isAvailable={true}
				isPlayable={true}
				isCurrent={true}
				isPlaying={false}
				isLoading={true}
				onplay={noop}
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/chapter-parts/ChapterActions.svelte"
	provenance="real"
	note="w20 volume-chapters: like / comments / download — отдельные кнопки ChapterLikeButton, ChapterCommentsButton, ChapterDownloadButton. demo-props: строка-модель из buildChapterRowModel, callbacks no-op; DownloadButton читает локальный downloadManager."
>
	<div class="ub-state-grid">
		<StateCell state="actions · лайк не поставлен · 12" provenance="real">
			<div class="flex justify-end p-3">
				<ChapterActions row={progressRow} onlike={noop} oncomments={noop} />
			</div>
		</StateCell>
		<StateCell state="actions · лайк поставлен · named version · 13" provenance="real">
			<div class="flex justify-end p-3">
				<ChapterActions row={likedRow} onlike={noop} oncomments={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/chapter-parts/ChapterListLoading.svelte"
	provenance="real"
	note="w20 volume-chapters: skeleton-список загрузки вкладки глав, вынесенный из VolumeChaptersTab. demo-props: нет — компонент статичный, разметка as-is."
>
	<StateCell state="loading · 5 skeleton-строк" provenance="real">
		<div class="w-[720px] max-w-full">
			<div class="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
				<ChapterListLoading />
			</div>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/chapter-parts/ChapterListEmpty.svelte"
	provenance="real"
	note="w20 volume-chapters: пустое состояние вкладки глав (текст strings.volume.chaptersEmptyOrLoading). demo-props: нет — компонент статичный, разметка as-is."
>
	<StateCell state="empty · глав нет или загружаются" provenance="real">
		<div class="w-[720px] max-w-full">
			<div class="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
				<ChapterListEmpty />
			</div>
		</div>
	</StateCell>
</Specimen>
