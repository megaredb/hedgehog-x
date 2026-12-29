<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';
	import { adminStrings } from '$lib/shared/constants';
	import { CloudDownload, Loader } from '@lucide/svelte';
	import {
		DriveImportBreadcrumb,
		DriveImportFilesTable,
		DriveImportFilesToolbar,
		DriveImportFolderList,
		DriveImportJobProgress,
		DriveImportSelectionSummary,
		DriveImportTargetCard,
		DriveImportUrlForm,
		applyChapterNumberInput,
		buildImportRows,
		clearImportSelection,
		driveImportJobStorageKey,
		driveImportOutcome,
		extractDriveApiErrorMessage,
		isDriveFolderListing,
		isDriveImportJobActive,
		isDriveImportJobSnapshot,
		parseChapterNumber,
		selectNewImportRows,
		selectedImportSummary,
		validateDriveImport,
		type DriveFolderEntryView,
		type DriveFolderListingView,
		type DriveFolderTrailItem,
		type DriveImportJobSnapshotView,
		type ExistingChapterOption,
		type ImportRow
	} from './media-parts';

	interface Props {
		volumeId: string;
		volumeTitle: string;
		existingChapters: ExistingChapterOption[];
		audioMaxBytes: number;
		onClose: () => void;
		onImported: () => Promise<void> | void;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let {
		volumeId,
		volumeTitle,
		existingChapters,
		audioMaxBytes,
		onClose,
		onImported,
		onToast
	}: Props = $props();

	let open = $state(true);
	let urlInput = $state('');
	let listing = $state<DriveFolderListingView | null>(null);
	let trail = $state<DriveFolderTrailItem[]>([]);
	let rows = $state<ImportRow[]>([]);
	let loading = $state(false);
	let loadError = $state('');
	let submitError = $state('');
	let starting = $state(false);
	let jobId = $state<string | null>(null);
	let job = $state<DriveImportJobSnapshotView | null>(null);
	let pollTimer: ReturnType<typeof setTimeout> | null = null;
	let completedOnce = false;
	let pollFailures = 0;
	let destroyed = false;

	const storageKey = $derived(driveImportJobStorageKey(volumeId));
	const existingByNumber = $derived(
		new Map(existingChapters.map((chapter) => [chapter.chapterNumber, chapter] as const))
	);
	const selectedSummary = $derived(selectedImportSummary(rows));
	const jobActive = $derived(isDriveImportJobActive(job));
	const busy = $derived(starting || jobActive);

	async function readApiError(response: Response): Promise<string> {
		try {
			const data: unknown = await response.json();
			return extractDriveApiErrorMessage(data) ?? adminStrings.driveImportNetworkError;
		} catch {
			// The response is not JSON (for example, a proxy error page).
			return adminStrings.driveImportNetworkError;
		}
	}

	function buildRows(current: DriveFolderListingView): ImportRow[] {
		return buildImportRows(current, existingByNumber, audioMaxBytes);
	}

	function clearFinishedJob(): void {
		if (job !== null && (job.status === 'queued' || job.status === 'running')) return;
		stopPolling();
		job = null;
		jobId = null;
		completedOnce = false;
		submitError = '';
	}

	async function fetchFolder(input: string): Promise<DriveFolderListingView | null> {
		loading = true;
		loadError = '';
		try {
			const response = await fetch('/api/admin/drive/folder?url=' + encodeURIComponent(input));
			if (!response.ok) throw new Error(await readApiError(response));
			const data: unknown = await response.json();
			if (!isDriveFolderListing(data)) {
				throw new Error(adminStrings.driveImportNetworkError);
			}
			return data;
		} catch (error) {
			loadError = error instanceof Error ? error.message : adminStrings.driveImportNetworkError;
			return null;
		} finally {
			loading = false;
		}
	}

	async function loadRootFromUrl(): Promise<void> {
		const input = urlInput.trim();
		if (!input) {
			loadError = adminStrings.driveImportInvalidUrl;
			return;
		}
		clearFinishedJob();
		const data = await fetchFolder(input);
		if (!data) return;
		listing = data;
		trail = [{ id: data.id, name: data.name || data.id }];
		rows = buildRows(data);
	}

	async function openSubfolder(folder: DriveFolderEntryView): Promise<void> {
		clearFinishedJob();
		const data = await fetchFolder(folder.id);
		if (!data) return;
		listing = data;
		trail = [...trail, { id: data.id, name: data.name || folder.name }];
		rows = buildRows(data);
	}

	async function openTrail(index: number): Promise<void> {
		if (index >= trail.length - 1) return;
		const target = trail[index];
		if (!target) return;
		clearFinishedJob();
		const data = await fetchFolder(target.id);
		if (!data) return;
		listing = data;
		trail = [...trail.slice(0, index), { id: data.id, name: data.name || target.name }];
		rows = buildRows(data);
	}

	function selectNewRows(): void {
		rows = selectNewImportRows(rows, existingByNumber, audioMaxBytes);
	}

	function clearSelection(): void {
		rows = clearImportSelection(rows);
	}

	function toggleRow(fileId: string, enabled: boolean): void {
		rows = rows.map((row) => (row.fileId === fileId ? { ...row, enabled } : row));
	}

	function changeRowNumber(fileId: string, value: string): void {
		rows = rows.map((row) => (row.fileId === fileId ? applyChapterNumberInput(row, value) : row));
	}

	function changeRowTitle(fileId: string, value: string): void {
		rows = rows.map((row) => {
			if (row.fileId !== fileId) return row;
			const parsed = parseChapterNumber(row.chapterNumberText);
			if (parsed !== null && existingByNumber.has(parsed)) return row;
			return { ...row, title: value };
		});
	}

	function stopPolling(): void {
		if (pollTimer !== null) {
			clearTimeout(pollTimer);
			pollTimer = null;
		}
	}

	function schedulePoll(delay = 1000): void {
		stopPolling();
		if (destroyed) return;
		pollTimer = setTimeout(() => {
			pollTimer = null;
			void pollJob();
		}, delay);
	}

	function finishJob(snapshot: DriveImportJobSnapshotView): void {
		stopPolling();
		try {
			sessionStorage.removeItem(storageKey);
		} catch {
			// Storage can be unavailable.
		}
		if (completedOnce) return;
		completedOnce = true;
		rows = clearImportSelection(rows);
		const outcome = driveImportOutcome(snapshot);
		onToast(outcome.kind, outcome.text);
		void Promise.resolve(onImported()).catch(() => {});
	}

	async function pollJob(): Promise<void> {
		const id = jobId;
		if (!id || destroyed) return;
		try {
			const response = await fetch('/api/admin/drive/import/' + encodeURIComponent(id));
			if (response.status === 404) {
				stopPolling();
				submitError = adminStrings.driveImportJobNotFound;
				try {
					sessionStorage.removeItem(storageKey);
				} catch {
					// Storage can be unavailable.
				}
				return;
			}
			if (!response.ok) throw new Error(await readApiError(response));
			const snapshot: unknown = await response.json();
			if (!isDriveImportJobSnapshot(snapshot)) {
				throw new Error(adminStrings.driveImportNetworkError);
			}
			job = snapshot;
			pollFailures = 0;
			if (snapshot.status === 'queued' || snapshot.status === 'running') {
				schedulePoll();
				return;
			}
			finishJob(snapshot);
		} catch (error) {
			if (destroyed) return;
			pollFailures += 1;
			if (pollFailures <= 3) {
				schedulePoll(2000);
				return;
			}
			submitError = error instanceof Error ? error.message : adminStrings.driveImportNetworkError;
			stopPolling();
		}
	}

	async function startImport(): Promise<void> {
		submitError = '';
		if (busy || loading || !listing) return;
		const validation = validateDriveImport(rows, existingByNumber, audioMaxBytes);
		if (!validation.ok) {
			submitError = validation.error;
			return;
		}
		starting = true;
		try {
			const response = await fetch('/api/admin/drive/import', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ folderId: listing.id, volumeId, items: validation.items })
			});
			if (!response.ok) throw new Error(await readApiError(response));
			const payload = (await response.json()) as { jobId?: unknown };
			if (typeof payload.jobId !== 'string' || !payload.jobId) {
				throw new Error(adminStrings.driveImportStartFailed);
			}
			jobId = payload.jobId;
			job = null;
			completedOnce = false;
			pollFailures = 0;
			try {
				sessionStorage.setItem(storageKey, payload.jobId);
			} catch {
				// Storage can be unavailable.
			}
			void pollJob();
		} catch (error) {
			submitError = error instanceof Error ? error.message : adminStrings.driveImportNetworkError;
		} finally {
			starting = false;
		}
	}

	function close(): void {
		stopPolling();
		open = false;
		onClose();
	}

	onMount(() => {
		destroyed = false;
		try {
			const saved = sessionStorage.getItem(storageKey);
			if (saved) {
				jobId = saved;
				void pollJob();
			}
		} catch {
			// Storage can be unavailable.
		}
	});

	onDestroy(() => {
		destroyed = true;
		stopPolling();
	});
</script>

<BaseModal
	mobileDrawer
	bind:open
	title={adminStrings.driveImportTitle}
	description={adminStrings.driveImportDesc}
	widthClass="sm:max-w-5xl"
	onClose={close}
>
	<div class="min-h-0 space-y-4 pr-1">
		<DriveImportTargetCard {volumeTitle} />

		<DriveImportUrlForm
			bind:url={urlInput}
			{loading}
			{busy}
			onLoad={() => void loadRootFromUrl()}
		/>

		{#if loadError}
			<Alert variant="error">{loadError}</Alert>
		{/if}

		{#if listing}
			<DriveImportBreadcrumb
				{trail}
				disabled={busy || loading}
				onOpen={(index) => void openTrail(index)}
			/>

			{#if listing.truncated}
				<Alert variant="warning">
					{adminStrings.driveImportTruncated}
				</Alert>
			{/if}

			{#if listing.folders.length > 0}
				<DriveImportFolderList
					folders={listing.folders}
					disabled={busy || loading}
					onOpen={(folder) => void openSubfolder(folder)}
				/>
			{/if}

			{#if rows.length === 0}
				<Empty class={listing.folders.length > 0 ? 'p-4' : 'p-6'}>
					<EmptyDescription class="text-xs">
						{listing.folders.length > 0
							? adminStrings.driveImportNoAudio
							: adminStrings.driveImportNoEntries}
					</EmptyDescription>
				</Empty>
			{:else}
				<DriveImportFilesToolbar
					total={rows.length}
					disabled={busy || loading}
					onSelectNew={selectNewRows}
					onClear={clearSelection}
				/>

				<p class="text-[11px] text-muted-foreground">
					{adminStrings.driveImportConflictHint}
				</p>

				<DriveImportFilesTable
					{rows}
					{existingByNumber}
					{audioMaxBytes}
					{busy}
					onToggle={toggleRow}
					onChapterInput={changeRowNumber}
					onTitleInput={changeRowTitle}
				/>

				<DriveImportSelectionSummary
					selectedCount={selectedSummary.count}
					selectedBytes={selectedSummary.bytes}
					{audioMaxBytes}
				/>
			{/if}
		{/if}

		{#if submitError}
			<Alert variant="error">{submitError}</Alert>
		{/if}

		{#if job}
			<DriveImportJobProgress {job} />
		{/if}

		<div class="flex flex-wrap items-center justify-between gap-2">
			<Button
				size="sm"
				class="gap-1.5"
				loading={busy || loading}
				disabled={busy || loading || !listing}
				onclick={() => void startImport()}
			>
				{#if starting}
					<Loader class="h-3.5 w-3.5 animate-spin" />
				{:else}
					<CloudDownload class="h-3.5 w-3.5" />
				{/if}
				{starting ? adminStrings.driveImportStarting : adminStrings.driveImportStart}
			</Button>
			<Button type="button" size="sm" variant="outline" onclick={close}>
				{adminStrings.driveImportClose}
			</Button>
		</div>
	</div>
</BaseModal>
