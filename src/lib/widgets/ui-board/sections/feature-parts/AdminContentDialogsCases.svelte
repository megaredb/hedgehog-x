<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		BookDialogFields,
		DialogErrorAlert,
		DialogFormFooter,
		VolumeFormFields
	} from '$lib/features/admin/ui/content/dialog-parts';
	import IllustrationTimingEditor from '$lib/features/admin/ui/content/IllustrationTimingEditor.svelte';
	import HomeMediaPositionEditor from '$lib/features/admin/ui/content/HomeMediaPositionEditor.svelte';
	import type {
		AdminBook,
		AdminChapterOption,
		AdminVolume
	} from '$lib/features/admin/ui/content/types';
	import type { IllustrationTimingRow } from '$lib/features/admin/ui/content/dialog-parts';

	// Demo props: component state is replaced with representative book/volume fixtures.
	const demoBook: AdminBook = {
		id: 'demo-book',
		title: 'Тени над Невой',
		description: 'Город засыпает, а история только начинается.',
		coverUrl: '/img/overlord.webp',
		coverWidth: null,
		coverHeight: null,
		blurhash: null,
		themeColor: '7c3aed',
		homeImageUrl: '/img/overlord.webp',
		homeVideoUrl: '/video/mushoku_tensei.webm',
		homeImagePortraitX: 64,
		homeImagePortraitY: 38,
		homeImageLandscapeX: 42,
		homeImageLandscapeY: 58,
		homeVideoPortraitX: 36,
		homeVideoPortraitY: 62,
		homeVideoLandscapeX: 58,
		homeVideoLandscapeY: 44,
		sortOrder: 1,
		status: 'ongoing',
		createdAt: null,
		updatedAt: null,
		volumeCount: 3
	};

	const demoVolume: AdminVolume = {
		id: 'demo-volume',
		bookId: 'demo-book',
		bookTitle: 'Тени над Невой',
		volumeNumber: 1,
		sortOrder: 1,
		displayLabel: 'Том 1',
		badgeLabel: 'Новинка',
		title: 'Первый снег',
		description: 'Первая часть истории.',
		coverUrl: '/img/overlord.webp',
		coverWidth: null,
		coverHeight: null,
		blurhash: null,
		status: 'ongoing',
		published: true,
		createdAt: null,
		updatedAt: null,
		chapterCount: 12,
		illustrationCount: 4,
		archiveCount: 0
	};

	const demoDraftVolume: AdminVolume = { ...demoVolume, published: false, status: 'hiatus' };

	const demoChapters: AdminChapterOption[] = [
		{
			id: 'demo-ch-1',
			chapterNumber: 1,
			title: 'Первый снег',
			durationSeconds: 1234,
			parentChapterId: null
		},
		{
			id: 'demo-ch-2',
			chapterNumber: 2,
			title: 'Старый мост',
			durationSeconds: 987,
			parentChapterId: null
		},
		{
			id: 'demo-ch-3',
			chapterNumber: 3,
			title: 'Последний маяк',
			durationSeconds: 1420,
			parentChapterId: null
		}
	];

	let filledTimings = $state<IllustrationTimingRow[]>([
		{ chapterId: 'demo-ch-1', seconds: '320.9' },
		{ chapterId: 'demo-ch-3', seconds: '65' }
	]);
	let emptyTimings = $state<IllustrationTimingRow[]>([]);

	const noop = () => {};
</script>

<Specimen
	file="src/lib/features/admin/ui/content/dialog-parts/BookDialogFields.svelte"
	provenance="real"
	note="w23 admin-content-dialogs: BookDialogFields вынесены из BookDialog; демо-props: AdminBook «Тени над Невой», editing=true и create-состояние"
>
	<div class="ub-state-grid">
		<StateCell state="book · editing / заполнено" provenance="real">
			<div class="w-[620px] max-w-full space-y-4">
				<BookDialogFields book={demoBook} editing={true} />
			</div>
		</StateCell>
		<StateCell state="book · create / пусто" provenance="real">
			<div class="w-[620px] max-w-full space-y-4">
				<BookDialogFields book={null} editing={false} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/dialog-parts/VolumeFormFields.svelte"
	provenance="real"
	note="w23 admin-content-dialogs: VolumeFormFields + ContentStatusSelect; демо-props: AdminVolume published=true / draft; переключатель публикации настоящий"
>
	<div class="ub-state-grid">
		<StateCell state="volume · published" provenance="real">
			<div class="w-[680px] max-w-full space-y-4">
				<VolumeFormFields bookId={demoBook.id} volume={demoVolume} />
			</div>
		</StateCell>
		<StateCell state="volume · draft / hiatus" provenance="real">
			<div class="w-[680px] max-w-full space-y-4">
				<VolumeFormFields bookId={demoBook.id} volume={demoDraftVolume} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/IllustrationTimingEditor.svelte"
	provenance="real"
	note="w23 admin-content-dialogs: IllustrationTimingEditor → IllustrationTimingRow + illustration-timing; демо-props: 3 главы, 2 тайминга и пустой набор"
>
	<div class="ub-state-grid">
		<StateCell state="timings · 2 из 3 глав" provenance="real">
			<div class="w-[620px] max-w-full">
				<IllustrationTimingEditor
					chapters={demoChapters}
					bind:timings={filledTimings}
					onchange={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="timings · пусто" provenance="real">
			<div class="w-[620px] max-w-full">
				<IllustrationTimingEditor
					chapters={demoChapters}
					bind:timings={emptyTimings}
					onchange={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/HomeMediaPositionEditor.svelte"
	provenance="real"
	note="w23 admin-content-dialogs: HomeMediaPositionEditor → HomeMediaPositionPreview + home-media-position; демо-props: static image/video из /img и /video либо пустые URL"
>
	<div class="ub-state-grid">
		<StateCell state="media · заполнено / pointer drag" provenance="real">
			<div class="w-[460px] max-w-full">
				<HomeMediaPositionEditor
					imageUrl="/img/overlord.webp"
					videoUrl="/video/mushoku_tensei.webm"
					imagePortraitX={64}
					imagePortraitY={38}
					imageLandscapeX={42}
					imageLandscapeY={58}
					videoPortraitX={36}
					videoPortraitY={62}
					videoLandscapeX={58}
					videoLandscapeY={44}
				/>
			</div>
		</StateCell>
		<StateCell state="media · пусто" provenance="real">
			<div class="w-[460px] max-w-full">
				<HomeMediaPositionEditor imageUrl={null} videoUrl={null} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/dialog-parts/DialogFormFooter.svelte"
	provenance="real"
	note="w23 admin-content-dialogs: DialogFormFooter (edit → AdminFormSaveBar, create → submit/cancel) + DialogErrorAlert; демо-props: pending/justSaved/dirty, callbacks no-op"
>
	<div class="ub-state-grid">
		<StateCell state="footer · create / pending" provenance="real">
			<div class="w-[620px] max-w-full space-y-3">
				<DialogErrorAlert message="Не удалось сохранить книгу. Попробуйте ещё раз." />
				<DialogFormFooter
					editing={false}
					dirty={false}
					pending={true}
					submitLabel="Создать книгу"
					pendingLabel="Создаём…"
					onClose={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="footer · edit / dirty" provenance="real">
			<div class="w-[620px] max-w-full">
				<DialogFormFooter
					editing={true}
					dirty={true}
					pending={false}
					justSaved={false}
					submitLabel="Создать иллюстрацию"
					pendingLabel="Добавляем…"
					onClose={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>
