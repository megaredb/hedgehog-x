<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import {
		MediaDeleteConfirmModal,
		MediaLibraryCard,
		MediaLibraryEmpty,
		MediaLibraryError,
		MediaLibraryGrid,
		MediaLibraryList,
		MediaLibraryPagination,
		MediaLibraryStats,
		MediaLibraryToolbar,
		MediaMetadataModal,
		MediaPageHeader,
		MediaPreviewModal,
		MediaSelectionBar,
		MediaUnavailableCard,
		MediaUnavailableEntry,
		R2OrphanCleanupConfirm,
		R2OrphanCleanupToolbar,
		R2OrphanScanResult,
		type MediaUnavailableEntryData,
		type OrphanScanResult
	} from '$lib/features/admin/ui/media/media-parts';

	const noop = () => {};

	// Demo props only: the components are real, the fixtures below stand in for
	// API responses. No request is made by the board specimens.
	const demoCover: MediaLibraryFile = {
		id: 'w26-media-1',
		key: 'books/teni-oblakov/cover.webp',
		url: '/img/overlord.webp',
		name: 'teni-oblakov-cover.webp',
		size: 184_320,
		lastModified: '2026-12-20T12:00:00Z',
		type: 'image',
		folder: 'books',
		mimeType: 'image/webp',
		width: 800,
		height: 1200,
		alt: 'Обложка «Тени над Невой»',
		tags: ['обложка', 'том 3', 'арт'],
		usedIn: [{ kind: 'book', id: 'book-1', label: 'Тени над Невой / Обложка' }]
	};

	const demoSticker: MediaLibraryFile = {
		id: 'w26-media-2',
		key: 'broadcasts/hand-wave.webm',
		url: '/video/overlord.webm',
		name: 'hand-wave.webm',
		size: 2_097_152,
		lastModified: '2026-12-19T09:40:00Z',
		type: 'video',
		folder: 'broadcasts',
		mimeType: 'video/webm',
		width: 640,
		height: 360,
		alt: 'Анимированный стикер',
		usedIn: []
	};

	const demoAudio: MediaLibraryFile = {
		id: 'w26-media-3',
		key: 'audio/prologue.mp3',
		url: '/audio/demo.mp3',
		name: 'prologue.mp3',
		size: 5_452_800,
		lastModified: '2026-12-18T07:10:00Z',
		type: 'audio',
		folder: 'audio',
		mimeType: 'audio/mpeg',
		durationSeconds: 341,
		usedIn: []
	};

	const demoDocument: MediaLibraryFile = {
		id: 'w26-media-4',
		key: 'documents/press-kit.pdf',
		url: '/documents/press-kit.pdf',
		name: 'press-kit.pdf',
		size: 2_734_080,
		lastModified: '2026-12-17T16:05:00Z',
		type: 'document',
		folder: 'documents',
		mimeType: 'application/pdf',
		usedIn: [{ kind: 'page', id: 'page-about', label: 'Сайт / О проекте' }]
	};

	const demoFiles = [demoCover, demoSticker, demoAudio, demoDocument];
	const demoSelected = { [demoCover.key]: demoCover };

	const demoUnavailable: MediaUnavailableEntryData = {
		id: 'w26-error-1',
		message: 'Не удалось загрузить /media/books/missing.webp',
		stack:
			'Error: 404 Not Found\n    at pageUrl (/src/lib/shared/lib/media-error-reporter.ts:42:11)',
		route: '/book/teni-oblakov',
		url: 'https://hedgehog-inc.localhost/media/books/missing.webp',
		method: 'GET',
		status: 404,
		occurrences: 7,
		firstSeenAt: '2026-12-20T08:00:00Z',
		lastSeenAt: '2026-12-24T09:30:00Z',
		userId: 'w26-user-1',
		userName: 'Анна Ковалёва',
		userCustomName: null
	};

	const demoOrphanResult: OrphanScanResult = {
		source: 'r2',
		scope: 'all',
		totalCount: 3,
		avatarCount: 1,
		broadcastCount: 1,
		otherCount: 1,
		totalBytes: 8_912_896,
		truncated: false,
		minAgeHours: 24,
		deleteAllowed: true,
		sampleKeys: [
			{ key: 'avatars/old-anna.png', size: 1_048_576, lastModified: '2026-11-02T10:15:00Z' },
			{ key: 'broadcasts/old-cover.webp', size: 2_097_152, lastModified: '2026-11-05T18:00:00Z' },
			{ key: 'library/unused-banner.png', size: 5_767_168, lastModified: '2026-11-12T09:00:00Z' }
		]
	};

	const demoOrphanBlocked: OrphanScanResult = {
		...demoOrphanResult,
		scope: 'user_uploads',
		deleteAllowed: false,
		avatarCount: 1,
		broadcastCount: 1,
		otherCount: undefined,
		totalCount: 2,
		totalBytes: 3_145_728
	};

	let previewOpen = $state(true);
	let metadataOpen = $state(true);
	let deleteOpen = $state(true);
	let orphanConfirmOpen = $state(true);
</script>

<Specimen
	file="src/lib/features/admin/ui/media/media-parts/MediaLibraryToolbar.svelte"
	provenance="real"
	note="w26 admin-media: MediaLibraryToolbar + MediaLibraryStats. demo-props: 4 mock-папки, total=148, defaultFolder=books, обработчики no-op; данные mock."
>
	<StateCell state="панель · поиск, тип, папка, вид, синхронизация R2" provenance="real">
		<div class="w-[1100px] max-w-full space-y-3">
			<MediaLibraryToolbar
				search=""
				activeType="all"
				activeFolder=""
				folders={['books', 'illustrations', 'audio', 'broadcasts']}
				unusedOnly={false}
				viewMode="masonry"
				lockedType={null}
				syncing={false}
				isFullAdmin={true}
				onsearch={noop}
				ontypechange={noop}
				onfolderchange={noop}
				onunusedtoggle={noop}
				onviewchange={noop}
				onsync={noop}
			/>
			<MediaLibraryStats total={148} defaultFolder="books" />
		</div>
	</StateCell>
	<StateCell state="неиспользуемые · список · синхронизация" provenance="real">
		<div class="w-[1100px] max-w-full space-y-3">
			<MediaLibraryToolbar
				search="обложка"
				activeType="audio"
				activeFolder="audio"
				folders={['books', 'illustrations', 'audio', 'broadcasts']}
				unusedOnly={true}
				viewMode="list"
				lockedType={null}
				syncing={true}
				isFullAdmin={true}
				onsearch={noop}
				ontypechange={noop}
				onfolderchange={noop}
				onunusedtoggle={noop}
				onviewchange={noop}
				onsync={noop}
			/>
			<MediaLibraryStats total={12} defaultFolder="" />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/media/media-parts/MediaLibraryGrid.svelte"
	provenance="real"
	note="w26 admin-media: MediaLibraryGrid + MediaLibraryCard (коллаж) на demo-файлах: использованная обложка, свободный видео-стикер, аудио и PDF. isFullAdmin=true, mode=manage, deleteAllowed=true; обработчики no-op, данные mock."
>
	<StateCell state="коллаж · обложка/используется, видео, аудио, документ" provenance="real">
		<div class="w-[1100px] max-w-full space-y-3">
			<MediaLibraryGrid
				files={demoFiles}
				selectedFilesMap={demoSelected}
				multiple={true}
				mode="manage"
				isFullAdmin={true}
				deleteAllowed={true}
				onopen={noop}
				onedit={noop}
				ondelete={noop}
			/>
			<MediaLibraryCard
				file={demoAudio}
				isSelected={false}
				multiple={false}
				mode="manage"
				isFullAdmin={true}
				deleteAllowed={false}
				onopen={noop}
				onedit={noop}
				ondelete={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/media/media-parts/MediaLibraryList.svelte"
	provenance="real"
	note="w26 admin-media: MediaLibraryList + MediaLibraryListRow (список): миниатюры, исп., ключ, размер и дата. demo-props: четыре mock-файла; выбран один; обработчики no-op."
>
	<StateCell state="список · исп. 1, дата, выбранный файл" provenance="real">
		<div class="w-[1100px] max-w-full">
			<MediaLibraryList
				files={demoFiles}
				selectedFilesMap={demoSelected}
				multiple={true}
				mode="manage"
				isFullAdmin={true}
				onopen={noop}
				onedit={noop}
				ondelete={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/media/media-parts/MediaPreviewModal.svelte"
	provenance="real"
	note="w26 admin-media: MediaPreviewModal (inline modal=false), MediaMetadataModal с заполненными полями и MediaDeleteConfirmModal. demo-props: mock-файл с usedIn, mock-tags; из-за inline-превью ссылки не открываются, PATCH/DELETE не отправляются."
>
	<StateCell state="превью · метаданные · подтверждение удаления" provenance="real">
		<div class="ub-state-grid">
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<MediaPreviewModal
					bind:open={previewOpen}
					file={demoCover}
					onedit={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<MediaMetadataModal
					bind:open={metadataOpen}
					file={demoCover}
					onupdated={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
			<div class="ub-inline-modal ub-feature-modal-frame">
				<MediaDeleteConfirmModal
					bind:open={deleteOpen}
					file={demoSticker}
					pending={false}
					onconfirm={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/media/media-parts/MediaLibraryEmpty.svelte"
	provenance="real"
	note="w26 admin-media: состояния MediaLibraryEmpty (загрузка/пусто с поиском), MediaLibraryError и MediaLibraryPagination; MediaSelectionBar для multiple pick. demo-props: loading, search, error и selected mock; обработчики no-op."
>
	<StateCell state="загрузка · пусто · ошибка · показать ещё · выбор нескольких" provenance="real">
		<div class="ub-state-grid">
			<div class="w-full rounded-xl border border-border/50 p-3">
				<MediaLibraryEmpty loading={true} needsSync={false} search="" />
			</div>
			<div class="w-full space-y-3 rounded-xl border border-border/50 p-3">
				<MediaLibraryEmpty loading={false} needsSync={false} search="книга" />
				<MediaLibraryError error="Не удалось загрузить файлы" />
				<MediaLibraryPagination loading={false} onloadmore={noop} />
			</div>
			<div class="w-full rounded-xl border border-border/50 p-3">
				<MediaSelectionBar selected={[demoCover, demoSticker]} onreset={noop} onapply={noop} />
			</div>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/media/media-parts/MediaPageHeader.svelte"
	provenance="real"
	note="w26 admin-media: части страницы — MediaPageHeader (hasR2=true), MediaUnavailableEntry в раскрытой карточке, R2OrphanCleanupToolbar + R2OrphanScanResult (deleteAllowed=false) и R2OrphanCleanupConfirm. demo-props: unavailable entry и orphan scan mock; формы/обработчики no-op, сеть не вызывается."
>
	<StateCell
		state="страница · header, недоступный файл, отчёт об orphan-очистке и confirm"
		provenance="real"
	>
		<div class="w-[1100px] max-w-full space-y-4">
			<MediaPageHeader hasR2={true} deleteAllowed={false} />
			<MediaUnavailableCard count={1} entries={[demoUnavailable]} />
			<div class="rounded-xl border border-border/50 p-3.5">
				<MediaUnavailableEntry entry={demoUnavailable} />
			</div>
			<div class="space-y-3 rounded-xl border border-border/50 p-3.5">
				<R2OrphanCleanupToolbar
					allowScopeSwitch={true}
					scope="user_uploads"
					scanning={false}
					cleaning={false}
					result={demoOrphanBlocked}
					onscopechange={noop}
					onscan={noop}
					oncleanuprequest={noop}
				/>
				<R2OrphanScanResult result={demoOrphanBlocked} />
				<R2OrphanScanResult result={demoOrphanResult} />
			</div>
			<div class="ub-inline-modal ub-feature-modal-frame">
				<R2OrphanCleanupConfirm
					bind:open={orphanConfirmOpen}
					scope="all"
					scanResult={demoOrphanResult}
					onconfirm={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
		</div>
	</StateCell>
</Specimen>
