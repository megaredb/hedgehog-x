<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import MediaField from '$lib/features/admin/ui/content/MediaField.svelte';
	import {
		DriveImportFilesTable,
		DriveImportFolderList,
		DriveImportJobProgress,
		DriveImportUrlForm,
		buildImportRows,
		type DriveFolderEntryView,
		type DriveFolderListingView,
		type DriveImportJobSnapshotView,
		type ExistingChapterOption
	} from '$lib/features/admin/ui/content/media-parts';

	const noop = () => {};

	const MB = 1024 * 1024;
	const AUDIO_MAX_BYTES = 500 * MB;

	// Demo props: the board substitutes the page volume/chapter data with fixed fixtures.
	const existingChapters: ExistingChapterOption[] = [
		{ id: 'admin-media-chapter-4', chapterNumber: 4, title: 'Глава 4. Старый мост' }
	];
	const existingByNumber = new Map(
		existingChapters.map((chapter) => [chapter.chapterNumber, chapter] as const)
	);

	const folder = (id: string, name: string): DriveFolderEntryView => ({
		id,
		name,
		mimeType: 'application/vnd.google-apps.folder',
		size: null,
		modifiedAt: null,
		isFolder: true
	});

	const demoFolders: DriveFolderEntryView[] = [
		folder('admin-media-folder-1', 'Главы 1–10'),
		folder('admin-media-folder-2', 'Old version 1'),
		folder('admin-media-folder-3', 'Бонусные истории')
	];
	const demoListing: DriveFolderListingView = {
		id: 'admin-media-root',
		name: 'Google Drive · Том 2',
		folders: demoFolders,
		files: [
			{
				id: 'admin-media-file-5',
				name: '05. Ночные огни.mp3',
				mimeType: 'audio/mpeg',
				size: 48 * MB,
				modifiedAt: null,
				isFolder: false
			},
			{
				id: 'admin-media-file-4',
				name: '04. Старый мост.mp3',
				mimeType: 'audio/mpeg',
				size: 52 * MB,
				modifiedAt: null,
				isFolder: false
			},
			{
				id: 'admin-media-file-bonus',
				name: 'Бонус.mp3',
				mimeType: 'audio/mpeg',
				size: 18 * MB,
				modifiedAt: null,
				isFolder: false
			},
			{
				id: 'admin-media-file-6',
				name: '06. Огромная глава.mp3',
				mimeType: 'audio/mpeg',
				size: 700 * MB,
				modifiedAt: null,
				isFolder: false
			}
		],
		truncated: false
	};
	const demoRows = buildImportRows(demoListing, existingByNumber, AUDIO_MAX_BYTES);

	const jobItem = (overrides: Partial<DriveImportJobSnapshotView['items'][number]>) => ({
		fileId: 'admin-media-item',
		name: '05. Ночные огни.mp3',
		size: 48 * MB,
		chapterNumber: 5,
		title: 'Ночные огни',
		action: 'create' as const,
		status: 'pending' as const,
		bytesDone: 0,
		error: null,
		chapterId: null,
		...overrides
	});

	const runningJob: DriveImportJobSnapshotView = {
		id: 'admin-media-job-running',
		status: 'running',
		folderId: 'admin-media-root',
		volumeId: 'admin-media-volume',
		createdAt: 1800000000,
		startedAt: 1800000010,
		finishedAt: null,
		error: null,
		totalBytes: 140 * MB,
		bytesDone: 62 * MB,
		items: [
			jobItem({ fileId: 'admin-media-item-6', chapterNumber: 6, status: 'pending' }),
			jobItem({ fileId: 'admin-media-item-5', status: 'downloading', bytesDone: 14 * MB }),
			jobItem({
				fileId: 'admin-media-item-7',
				chapterNumber: 7,
				status: 'done',
				bytesDone: 48 * MB,
				chapterId: 'admin-media-chapter-7'
			})
		]
	};

	const failedJob: DriveImportJobSnapshotView = {
		...runningJob,
		id: 'admin-media-job-failed',
		status: 'failed',
		finishedAt: 1800000100,
		bytesDone: 48 * MB,
		error: 'Не удалось скачать файл из Google Drive',
		items: [
			jobItem({
				fileId: 'admin-media-item-7',
				chapterNumber: 7,
				status: 'done',
				bytesDone: 48 * MB,
				chapterId: 'admin-media-chapter-7'
			}),
			jobItem({
				fileId: 'admin-media-item-5',
				status: 'failed',
				error: 'Файл недоступен: проверьте права на папку'
			})
		]
	};

	let demoUrl = $state('https://drive.google.com/drive/folders/admin-media-demo');
</script>

<Specimen
	file="src/lib/features/admin/ui/content/media-parts/DriveImportFilesTable.svelte"
	provenance="real"
	note="w23 admin-content-media: DriveImportFilesTable — номер/название/файл/действие; demo-props: строки из buildImportRows (новая, конфликт, без номера, сверх лимита), обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="строки · новая / замена / без номера / сверх лимита" provenance="real">
			<div class="w-[880px] max-w-full">
				<DriveImportFilesTable
					rows={demoRows}
					{existingByNumber}
					audioMaxBytes={AUDIO_MAX_BYTES}
					busy={false}
					onToggle={noop}
					onChapterInput={noop}
					onTitleInput={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="строки · busy — контролы disabled" provenance="real">
			<div class="w-[880px] max-w-full">
				<DriveImportFilesTable
					rows={demoRows}
					{existingByNumber}
					audioMaxBytes={AUDIO_MAX_BYTES}
					busy={true}
					onToggle={noop}
					onChapterInput={noop}
					onTitleInput={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/media-parts/DriveImportJobProgress.svelte"
	provenance="real"
	note="w23 admin-content-media: DriveImportJobProgress — Progress + статусы пунктов; demo-props: running 62/140 МБ и failed с ошибкой пункта, обработчиков нет"
>
	<div class="ub-state-grid">
		<StateCell state="job · running · 62 / 140 МБ" provenance="real">
			<div class="w-[620px] max-w-full">
				<DriveImportJobProgress job={runningJob} />
			</div>
		</StateCell>
		<StateCell state="job · failed · ошибка пункта" provenance="real">
			<div class="w-[620px] max-w-full">
				<DriveImportJobProgress job={failedJob} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/MediaField.svelte"
	provenance="real"
	note="w23 admin-content-media: MediaField → MediaFieldPreview + media-field helpers; demo-props: обложка с blurhash=null, пустое широкое изображение и видео, обработчики R2/лайтбокса настоящие"
>
	<div class="ub-state-grid">
		<StateCell state="image · cover · значение из R2" provenance="real">
			<div class="w-[460px] max-w-full">
				<MediaField
					kind="image"
					urlField="coverUrl"
					value="/img/mushoku_tensei.webp"
					label="Обложка тома"
					hint="Портретная обложка"
					aspect="cover"
					defaultFolder="volumes"
				/>
			</div>
		</StateCell>
		<StateCell state="image · wide · пустое значение" provenance="real">
			<div class="w-[460px] max-w-full">
				<MediaField
					kind="image"
					urlField="homeImageUrl"
					value={null}
					label="Изображение на главной"
					hint="Широкий кадр для главной"
					aspect="wide"
					defaultFolder="home"
				/>
			</div>
		</StateCell>
		<StateCell state="video · значение из R2" provenance="real">
			<div class="w-[460px] max-w-full">
				<MediaField
					kind="video"
					urlField="homeVideoUrl"
					value="/video/overlord.webm"
					label="Видео на главной"
					aspect="wide"
					defaultFolder="home"
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/media-parts/DriveImportFolderList.svelte"
	provenance="real"
	note="w23 admin-content-media: DriveImportFolderList — папки Drive и бейдж старой версии; demo-props: три папки, disabled-состояние, обработчик no-op"
>
	<div class="ub-state-grid">
		<StateCell state="папки · бейдж Old version" provenance="real">
			<div class="w-[620px] max-w-full">
				<DriveImportFolderList folders={demoFolders} disabled={false} onOpen={noop} />
			</div>
		</StateCell>
		<StateCell state="папки · disabled — идёт загрузка" provenance="real">
			<div class="w-[620px] max-w-full">
				<DriveImportFolderList folders={demoFolders} disabled={true} onOpen={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/media-parts/DriveImportUrlForm.svelte"
	provenance="real"
	note="w23 admin-content-media: DriveImportUrlForm — ссылка на папку и загрузка содержимого; demo-props: локальный $state url, loading/busy варианты, onLoad no-op"
>
	<div class="ub-state-grid">
		<StateCell state="url · заполнена · готова к загрузке" provenance="real">
			<div class="w-[620px] max-w-full">
				<DriveImportUrlForm bind:url={demoUrl} loading={false} busy={false} onLoad={noop} />
			</div>
		</StateCell>
		<StateCell state="url · loading — кнопка и поле disabled" provenance="real">
			<div class="w-[620px] max-w-full">
				<DriveImportUrlForm bind:url={demoUrl} loading={true} busy={false} onLoad={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>
