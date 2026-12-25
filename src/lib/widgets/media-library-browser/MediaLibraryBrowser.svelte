<script lang="ts">
	import { onMount } from 'svelte';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Alert } from '$lib/shared/ui/alert';
	import {
		Empty,
		EmptyContent,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { Spinner } from '$lib/shared/ui/spinner';
	import { HardDrive } from '@lucide/svelte';
	import { cn, formatBytes } from '$lib/shared/lib/utils';
	import type { MediaLibraryFile, MediaType } from '$lib/shared/types';
	import {
		buildMediaFilesQuery,
		createMediaUploadClient,
		detectUploadType,
		defaultMediaViewMode,
		defaultUploadFolder,
		filterUploadQueue,
		mediaPageLimit,
		MediaDeleteConfirmModal,
		MediaLibraryDropzone,
		MediaLibraryGrid,
		MediaLibraryList,
		MediaLibraryPagination,
		MediaLibraryStats,
		MediaLibraryToolbar,
		MediaMetadataModal,
		MediaPreviewModal,
		MediaSelectionBar,
		mergeMediaFiles,
		MULTIPART_THRESHOLD_BYTES,
		removeMediaFile,
		replaceMediaFile,
		uploadAccept,
		uploadCountLabel,
		uploadedFilesDelta,
		uploadProgressView,
		type MediaViewMode
	} from '$lib/features/admin/ui/media/media-parts';

	interface Props {
		mode?: 'pick' | 'manage';
		lockedType?: MediaType | null;
		multiple?: boolean;
		defaultFolder?: string;
		bookId?: string | null;
		volumeId?: string | null;
		isFullAdmin?: boolean;
		deleteAllowed?: boolean;
		onSelect?: (file: MediaLibraryFile) => void;
		onSelectMany?: (files: MediaLibraryFile[]) => void;
	}

	let {
		mode = 'pick',
		lockedType = null,
		multiple = false,
		defaultFolder = '',
		bookId = null,
		volumeId = null,
		isFullAdmin = false,
		deleteAllowed = false,
		onSelect,
		onSelectMany
	}: Props = $props();

	let activeType = $derived<MediaType | 'all'>(lockedType ?? 'all');
	let activeFolder = $state<string>('');
	let search = $state('');
	let unusedOnly = $state(false);
	let viewMode = $derived<MediaViewMode>(defaultMediaViewMode(lockedType));

	let files = $state.raw<MediaLibraryFile[]>([]);
	let folders = $state<string[]>([]);
	let total = $state(0);
	let page = $state(1);
	let hasMore = $state(false);
	let needsSync = $state(false);
	let maxBytes = $state(0);

	let loading = $state(false);
	let syncing = $state(false);
	let uploading = $state(false);
	let uploadProgress = $state('');
	let uploadPercent = $state<number | null>(null);
	let uploadBytesLabel = $state('');
	let uploadSpeedLabel = $state('');
	let error = $state('');

	let selectedFilesMap = $state<Record<string, MediaLibraryFile>>({});
	const selectedList = $derived(Object.values(selectedFilesMap));

	// Edit metadata modal
	let editingFile = $state<MediaLibraryFile | null>(null);
	let editOpen = $state(false);

	// Delete confirm modal
	let deletingFile = $state<MediaLibraryFile | null>(null);
	let deleteConfirmOpen = $state(false);
	let deletePending = $state(false);

	let requestId = 0;
	let searchTimer: ReturnType<typeof setTimeout> | null = null;

	const effectiveUploadType = $derived<MediaType>(
		lockedType ?? (activeType === 'all' ? 'image' : activeType)
	);

	const accept = $derived(uploadAccept(effectiveUploadType));

	let previewFile = $state<MediaLibraryFile | null>(null);
	let previewOpen = $state(false);

	const uploadClient = createMediaUploadClient({ onProgress: updateFileProgress });

	onMount(() => {
		void loadFiles(true);
		return () => {
			if (searchTimer) clearTimeout(searchTimer);
		};
	});

	function scheduleSearchReload() {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => {
			void loadFiles(true);
		}, 250);
	}

	async function loadFiles(reset: boolean) {
		const id = ++requestId;
		const nextPage = reset ? 1 : page + 1;
		if (reset) {
			error = '';
		}
		loading = true;
		try {
			const query = buildMediaFilesQuery({
				type: lockedType ?? activeType,
				page: nextPage,
				limit: mediaPageLimit(viewMode),
				folder: activeFolder,
				search,
				unusedOnly
			});
			const res = await fetch('/api/admin/r2/files?' + query, { cache: 'no-store' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? adminStrings.r2LoadListError);
			if (id !== requestId) return;

			const incoming = (payload.files ?? []) as MediaLibraryFile[];
			files = reset ? incoming : mergeMediaFiles(files, incoming);
			page = payload.page ?? nextPage;
			total = Number(payload.total ?? incoming.length);
			hasMore = Boolean(payload.hasMore);
			needsSync = Boolean(payload.needsSync);
			if (Array.isArray(payload.folders)) folders = payload.folders;
			if (typeof payload.maxBytes === 'number') maxBytes = payload.maxBytes;

			if (reset && needsSync && isFullAdmin && !syncing) {
				void syncWithR2(true);
			}
		} catch (e) {
			if (id === requestId) error = e instanceof Error ? e.message : adminStrings.r2LoadFilesError;
		} finally {
			if (id === requestId) loading = false;
		}
	}

	async function syncWithR2(silent = false) {
		if (syncing) return;
		syncing = true;
		try {
			const res = await fetch('/api/admin/r2/sync', { method: 'POST' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось синхронизировать R2');
			if (!silent) {
				adminToast.success(
					`Синхронизация завершена: +${payload.added ?? 0}, удалено ${payload.removed ?? 0}, всего ${payload.total ?? 0}`
				);
			}
			await loadFiles(true);
		} catch (e) {
			if (!silent) {
				adminToast.error(e instanceof Error ? e.message : 'Ошибка синхронизации с R2');
			}
		} finally {
			syncing = false;
		}
	}

	function updateFileProgress(
		loaded: number,
		totalSize: number,
		startedAt: number,
		routeLabel?: string
	) {
		const view = uploadProgressView(loaded, totalSize, startedAt, routeLabel);
		uploadPercent = view.percent;
		uploadBytesLabel = view.bytesLabel;
		uploadSpeedLabel = view.speedLabel;
	}

	async function uploadFiles(fileList: FileList | File[]) {
		const queue = filterUploadQueue(fileList);
		if (!queue.length || uploading) return;
		uploading = true;
		uploadPercent = 0;
		uploadBytesLabel = '';
		error = '';
		const uploadedBatch: MediaLibraryFile[] = [];

		try {
			for (let idx = 0; idx < queue.length; idx++) {
				const file = queue[idx]!;
				uploadProgress =
					queue.length > 1 ? `Загрузка ${idx + 1} из ${queue.length}: ${file.name}` : file.name;
				uploadPercent = 0;
				uploadBytesLabel = `0 МБ / ${formatBytes(file.size)}`;
				const uploadType = detectUploadType(file, lockedType);
				const folder = defaultUploadFolder(uploadType, defaultFolder, activeFolder);

				const uploaded =
					uploadType !== 'image' && file.size > MULTIPART_THRESHOLD_BYTES
						? await uploadClient.uploadMultipartFile(file, uploadType, folder, {
								bookId,
								volumeId
							})
						: await uploadClient.uploadSingleFile(file, uploadType, folder, {
								bookId,
								volumeId
							});

				uploadPercent = 100;
				files = [uploaded, ...files.filter((item) => item.key !== uploaded.key)];
				uploadedBatch.push(uploaded);
				if (uploaded.deduplicated) {
					adminToast.success(
						`Файл «${uploaded.name}» уже есть в библиотеке — использована существующая копия`
					);
				}
			}

			if (mode === 'pick' && uploadedBatch.length > 0) {
				if (multiple) {
					const nextMap = { ...selectedFilesMap };
					for (const item of uploadedBatch) nextMap[item.key] = item;
					selectedFilesMap = nextMap;
					if (onSelectMany) {
						onSelectMany(uploadedBatch);
					}
				} else {
					onSelect?.(uploadedBatch[0]!);
				}
			} else if (mode === 'manage') {
				total += uploadedFilesDelta(uploadedBatch);
				adminToast.success(uploadCountLabel(uploadedBatch.length, uploadedBatch[0]?.name));
			}
		} catch (e) {
			error = e instanceof Error ? e.message : adminStrings.r2UploadFileError;
		} finally {
			uploading = false;
			uploadProgress = '';
			uploadPercent = null;
			uploadBytesLabel = '';
			uploadSpeedLabel = '';
			uploadClient.reset();
		}
	}

	function cancelActiveUpload(event: MouseEvent) {
		event.stopPropagation();
		uploadClient.cancel();
	}

	function openPreview(file: MediaLibraryFile) {
		previewFile = file;
		previewOpen = true;
	}

	function handleCardClick(file: MediaLibraryFile) {
		if (mode === 'manage') {
			openPreview(file);
			return;
		}
		if (multiple) {
			const nextMap = { ...selectedFilesMap };
			if (nextMap[file.key]) delete nextMap[file.key];
			else nextMap[file.key] = file;
			selectedFilesMap = nextMap;
			return;
		}
		onSelect?.(file);
	}

	function openEdit(file: MediaLibraryFile, event?: MouseEvent) {
		event?.stopPropagation();
		editingFile = file;
		editOpen = true;
	}

	function handleMetadataUpdated(updated: MediaLibraryFile) {
		files = replaceMediaFile(files, updated);
	}

	function askDelete(file: MediaLibraryFile, event?: MouseEvent) {
		event?.stopPropagation();
		deletingFile = file;
		deleteConfirmOpen = true;
	}

	async function confirmDelete() {
		if (!deletingFile?.id || deletePending) return;
		deletePending = true;
		try {
			const res = await fetch(`/api/admin/r2/files/${deletingFile.id}`, { method: 'DELETE' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось удалить файл');
			files = removeMediaFile(files, deletingFile?.id);
			total = Math.max(0, total - 1);
			deleteConfirmOpen = false;
			adminToast.success('Файл удалён');
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка удаления');
			deleteConfirmOpen = false;
		} finally {
			deletePending = false;
		}
	}

	function handleSearch(value: string) {
		search = value;
		scheduleSearchReload();
	}

	function handleTypeChange(value: MediaType | 'all') {
		activeType = value;
		if (value !== 'all' && value !== 'image') viewMode = 'list';
		void loadFiles(true);
	}

	function handleFolderChange(value: string) {
		activeFolder = value;
		void loadFiles(true);
	}

	function handleUnusedToggle() {
		unusedOnly = !unusedOnly;
		void loadFiles(true);
	}

	export function resetSelection() {
		selectedFilesMap = {};
	}
</script>

<div class="space-y-4">
	<MediaLibraryDropzone
		{uploading}
		{uploadProgress}
		{uploadPercent}
		{uploadBytesLabel}
		{uploadSpeedLabel}
		{multiple}
		{mode}
		{defaultFolder}
		{activeFolder}
		{maxBytes}
		accept={mode === 'manage' && activeType === 'all' ? undefined : accept}
		onfiles={uploadFiles}
		oncancel={cancelActiveUpload}
	/>

	{#if error}
		<Alert variant="error">{error}</Alert>
	{/if}

	<MediaLibraryToolbar
		{search}
		{activeType}
		{activeFolder}
		{folders}
		{unusedOnly}
		{viewMode}
		{lockedType}
		{syncing}
		{isFullAdmin}
		onsearch={handleSearch}
		ontypechange={handleTypeChange}
		onfolderchange={handleFolderChange}
		onunusedtoggle={handleUnusedToggle}
		onviewchange={(next) => (viewMode = next)}
		onsync={() => void syncWithR2(false)}
	/>

	<MediaLibraryStats {total} {defaultFolder} />

	<div
		class={cn('rounded-xl border border-border/50 p-3', mode === 'pick' ? 'min-h-48' : 'min-h-64')}
	>
		{#if files.length === 0}
			{#if loading}
				<Empty class="p-12 text-xs text-muted-foreground">
					<EmptyContent>
						<Spinner
							size="lg"
							label={adminStrings.r2LoadingFiles}
							showLabel
							class="flex-col gap-2"
						/>
					</EmptyContent>
				</Empty>
			{:else}
				<Empty class="p-12">
					<EmptyMedia variant="icon"><HardDrive class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
					<EmptyHeader>
						<EmptyTitle>{adminStrings.r2FilesNotFound}</EmptyTitle>
						<EmptyDescription>
							{needsSync
								? 'Каталог ещё пуст. Нажмите «Синхронизировать R2», чтобы проиндексировать существующие файлы.'
								: search
									? adminStrings.r2TryOtherQuery
									: adminStrings.r2UploadFirstFile}
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			{/if}
		{:else if viewMode === 'masonry'}
			<MediaLibraryGrid
				{files}
				{selectedFilesMap}
				{multiple}
				{mode}
				{isFullAdmin}
				{deleteAllowed}
				onopen={handleCardClick}
				onedit={openEdit}
				ondelete={askDelete}
			/>
		{:else}
			<MediaLibraryList
				{files}
				{selectedFilesMap}
				{multiple}
				{mode}
				{isFullAdmin}
				onopen={handleCardClick}
				onedit={openEdit}
				ondelete={askDelete}
			/>
		{/if}

		{#if hasMore}
			<MediaLibraryPagination {loading} onloadmore={() => void loadFiles(false)} />
		{/if}
	</div>

	{#if mode === 'pick' && multiple}
		<MediaSelectionBar
			selected={selectedList}
			onreset={resetSelection}
			onapply={() => {
				onSelectMany?.(selectedList);
				resetSelection();
			}}
		/>
	{/if}
</div>

<MediaPreviewModal bind:open={previewOpen} file={previewFile} onedit={openEdit} />
<MediaMetadataModal bind:open={editOpen} file={editingFile} onupdated={handleMetadataUpdated} />
<MediaDeleteConfirmModal
	bind:open={deleteConfirmOpen}
	file={deletingFile}
	pending={deletePending}
	onconfirm={confirmDelete}
/>
