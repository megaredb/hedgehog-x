<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import adminStrings from '$lib/constants/strings-admin';
	import {
		DRIVE_IMPORT_MAX_FILES,
		DRIVE_IMPORT_MAX_CHAPTER_NUMBER,
		DRIVE_IMPORT_MAX_TOTAL_BYTES,
		DRIVE_IMPORT_TITLE_MAX
	} from '$lib/drive/limits';
	import { isDriveAudioFile, suggestDriveChapter } from '$lib/drive/mapping';
	import { formatBytes } from '$lib/utils/format';
	import {
		ChevronRight,
		CloudDownload,
		FileAudio,
		Folder,
		Loader,
		TriangleAlert
	} from '@lucide/svelte';

	interface ExistingChapterOption {
		id: string;
		chapterNumber: number;
		title: string;
	}

	interface DriveFolderEntryView {
		id: string;
		name: string;
		mimeType: string;
		size: number | null;
		modifiedAt: string | null;
		isFolder: boolean;
	}

	interface DriveFolderListingView {
		id: string;
		name: string;
		folders: DriveFolderEntryView[];
		files: DriveFolderEntryView[];
		truncated: boolean;
	}

	interface DriveImportJobItemView {
		fileId: string;
		name: string;
		size: number;
		chapterNumber: number;
		title: string;
		action: 'create' | 'update';
		status: 'pending' | 'downloading' | 'saving' | 'done' | 'failed';
		bytesDone: number;
		error: string | null;
		chapterId: string | null;
	}

	interface DriveImportJobSnapshotView {
		id: string;
		status: 'queued' | 'running' | 'done' | 'failed';
		folderId: string;
		volumeId: string;
		createdAt: number;
		startedAt: number | null;
		finishedAt: number | null;
		error: string | null;
		totalBytes: number;
		bytesDone: number;
		items: DriveImportJobItemView[];
	}

	interface ImportRow {
		fileId: string;
		name: string;
		size: number;
		chapterNumberText: string;
		title: string;
		enabled: boolean;
	}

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
	let trail = $state<Array<{ id: string; name: string }>>([]);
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

	const storageKey = $derived('hedgehog:drive-import-job:' + volumeId);
	const existingByNumber = $derived(
		new Map(existingChapters.map((chapter) => [chapter.chapterNumber, chapter] as const))
	);
	const selectedRows = $derived(rows.filter((row) => row.enabled));
	const selectedBytes = $derived(selectedRows.reduce((sum, row) => sum + row.size, 0));
	const selectedCount = $derived(selectedRows.length);
	const jobActive = $derived(job !== null && (job.status === 'queued' || job.status === 'running'));
	const busy = $derived(starting || jobActive);
	const progressPercent = $derived(
		job && job.totalBytes > 0
			? Math.min(100, Math.round((job.bytesDone / job.totalBytes) * 100))
			: 0
	);

	function parseChapterNumber(value: string): number | null {
		const trimmed = value.trim();
		if (!/^\d+$/.test(trimmed)) return null;
		const parsed = Number(trimmed);
		return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= DRIVE_IMPORT_MAX_CHAPTER_NUMBER
			? parsed
			: null;
	}

	async function readApiError(response: Response): Promise<string> {
		try {
			const data = (await response.json()) as { message?: unknown; error?: unknown };
			if (typeof data.message === 'string' && data.message) return data.message;
			if (typeof data.error === 'string' && data.error) return data.error;
		} catch {
			// The response is not JSON (for example, a proxy error page).
		}
		return adminStrings.driveImportNetworkError;
	}

	function buildRows(current: DriveFolderListingView): ImportRow[] {
		return current.files
			.filter((file) => isDriveAudioFile(file) && file.size !== null && file.size > 0)
			.map((file) => {
				const size = file.size ?? 0;
				const suggestion = suggestDriveChapter(file.name);
				const exists =
					suggestion.chapterNumber !== null && existingByNumber.has(suggestion.chapterNumber);
				return {
					fileId: file.id,
					name: file.name,
					size,
					chapterNumberText:
						suggestion.chapterNumber === null ? '' : String(suggestion.chapterNumber),
					title: suggestion.title,
					enabled: suggestion.chapterNumber !== null && !exists && size <= audioMaxBytes
				};
			});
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
			const data = (await response.json()) as DriveFolderListingView;
			if (
				!data ||
				typeof data.id !== 'string' ||
				!Array.isArray(data.folders) ||
				!Array.isArray(data.files)
			) {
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
		for (const row of rows) {
			const number = parseChapterNumber(row.chapterNumberText);
			if (number !== null && !existingByNumber.has(number) && row.size <= audioMaxBytes) {
				row.enabled = true;
			}
		}
	}

	function clearSelection(): void {
		for (const row of rows) row.enabled = false;
	}

	function handleChapterNumberInput(row: ImportRow, value: string): void {
		row.chapterNumberText = value;
		if (parseChapterNumber(value) === null) row.enabled = false;
	}

	function itemStatusLabel(status: DriveImportJobItemView['status']): string {
		switch (status) {
			case 'pending':
				return adminStrings.driveImportStatusPending;
			case 'downloading':
				return adminStrings.driveImportStatusDownloading;
			case 'saving':
				return adminStrings.driveImportStatusSaving;
			case 'done':
				return adminStrings.driveImportStatusDone;
			default:
				return adminStrings.driveImportStatusFailed;
		}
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
		for (const row of rows) row.enabled = false;
		const failed = snapshot.items.filter((item) => item.status === 'failed').length;
		if (snapshot.status === 'failed' || failed === snapshot.items.length) {
			onToast('error', adminStrings.driveImportJobFailed);
		} else if (failed > 0) {
			onToast('error', adminStrings.driveImportJobPartial);
		} else {
			onToast('success', adminStrings.driveImportJobDone);
		}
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
			const snapshot = (await response.json()) as DriveImportJobSnapshotView;
			if (!snapshot || typeof snapshot.id !== 'string' || !Array.isArray(snapshot.items)) {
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
		if (selectedCount === 0) {
			submitError = adminStrings.driveImportErrorSelect;
			return;
		}
		if (selectedCount > DRIVE_IMPORT_MAX_FILES) {
			submitError = adminStrings.driveImportErrorMaxFiles;
			return;
		}
		if (selectedBytes > DRIVE_IMPORT_MAX_TOTAL_BYTES) {
			submitError = adminStrings.driveImportErrorTooBig;
			return;
		}
		const seenNumbers: number[] = [];
		const items: Array<{
			fileId: string;
			chapterNumber: number;
			title: string;
			action: 'create' | 'update';
		}> = [];
		for (const row of selectedRows) {
			const number = parseChapterNumber(row.chapterNumberText);
			if (number === null) {
				submitError = adminStrings.driveImportErrorNumber;
				return;
			}
			if (seenNumbers.includes(number)) {
				submitError = adminStrings.driveImportErrorDuplicate;
				return;
			}
			if (row.size > audioMaxBytes) {
				submitError = adminStrings.driveImportFileTooLarge;
				return;
			}
			seenNumbers.push(number);
			const conflict = existingByNumber.get(number);
			const title = conflict ? conflict.title : row.title.trim();
			if (!conflict && !title) {
				submitError = adminStrings.driveImportErrorTitle;
				return;
			}
			if (title.length > DRIVE_IMPORT_TITLE_MAX) {
				submitError = adminStrings.driveImportErrorTitle;
				return;
			}
			items.push({
				fileId: row.fileId,
				chapterNumber: number,
				title,
				action: conflict ? 'update' : 'create'
			});
		}
		starting = true;
		try {
			const response = await fetch('/api/admin/drive/import', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ folderId: listing.id, volumeId, items })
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
	bind:open
	title={adminStrings.driveImportTitle}
	description={adminStrings.driveImportDesc}
	widthClass="sm:max-w-5xl"
	onClose={close}
>
	<div class="min-h-0 space-y-4 pr-1">
		<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
			<p class="text-[11px] text-muted-foreground">{adminStrings.driveImportTarget}</p>
			<p class="text-sm font-medium">{volumeTitle}</p>
			<p class="mt-1 text-[11px] text-muted-foreground">
				{adminStrings.driveImportOverwriteNote}
			</p>
		</div>

		<form
			class="flex flex-col gap-2 sm:flex-row sm:items-end"
			onsubmit={(event) => {
				event.preventDefault();
				void loadRootFromUrl();
			}}
		>
			<div class="min-w-0 flex-1 space-y-1.5">
				<Label for="drive-import-url" class="text-xs">{adminStrings.driveImportUrlLabel}</Label>
				<Input
					id="drive-import-url"
					bind:value={urlInput}
					placeholder={adminStrings.driveImportUrlPlaceholder}
					disabled={loading || busy}
					autocomplete="off"
				/>
			</div>
			<Button
				type="submit"
				size="sm"
				class="gap-1.5"
				disabled={loading || busy || !urlInput.trim()}
			>
				{#if loading}
					<Loader class="h-3.5 w-3.5 animate-spin" />
				{:else}
					<CloudDownload class="h-3.5 w-3.5" />
				{/if}
				{loading ? adminStrings.driveImportLoading : adminStrings.driveImportLoad}
			</Button>
		</form>

		{#if loadError}
			<div
				class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{loadError}</span>
			</div>
		{/if}

		{#if listing}
			<div class="flex flex-wrap items-center gap-1 text-xs">
				{#each trail as item, index (item.id)}
					{#if index < trail.length - 1}
						<button
							type="button"
							class="rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted"
							disabled={busy || loading}
							onclick={() => void openTrail(index)}
						>
							{item.name}
						</button>
						<ChevronRight class="h-3.5 w-3.5 text-muted-foreground" />
					{:else}
						<span class="font-medium">{item.name}</span>
					{/if}
				{/each}
			</div>

			{#if listing.truncated}
				<p
					class="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-300"
				>
					{adminStrings.driveImportTruncated}
				</p>
			{/if}

			{#if listing.folders.length > 0}
				<div class="space-y-1.5">
					<p class="text-xs font-semibold">{adminStrings.driveImportSubfolders}</p>
					<div class="grid gap-1.5 sm:grid-cols-2">
						{#each listing.folders as folder (folder.id)}
							<button
								type="button"
								class="flex min-w-0 items-center gap-2 rounded-md border border-border/60 bg-background px-2.5 py-2 text-left text-sm transition hover:bg-muted/60 disabled:opacity-60"
								disabled={busy || loading}
								onclick={() => void openSubfolder(folder)}
							>
								<Folder class="h-4 w-4 shrink-0 text-amber-500" />
								<span class="min-w-0 flex-1 truncate">{folder.name}</span>
								{#if /old\s*version/i.test(folder.name)}
									<Badge variant="outline" class="shrink-0 text-[10px]">
										{adminStrings.driveImportOldVersion}
									</Badge>
								{/if}
								<ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground" />
							</button>
						{/each}
					</div>
				</div>
			{/if}

			{#if rows.length === 0}
				{#if listing.folders.length === 0}
					<p
						class="rounded-lg border border-dashed border-border/60 px-3 py-6 text-center text-xs text-muted-foreground"
					>
						{adminStrings.driveImportNoEntries}
					</p>
				{:else}
					<p
						class="rounded-lg border border-dashed border-border/60 px-3 py-4 text-center text-xs text-muted-foreground"
					>
						{adminStrings.driveImportNoAudio}
					</p>
				{/if}
			{:else}
				<div class="flex flex-wrap items-center gap-2">
					<p class="flex items-center gap-1.5 text-xs font-semibold">
						<FileAudio class="h-4 w-4 text-primary" />
						{adminStrings.driveImportFiles}
						<span class="font-mono text-[10px] text-muted-foreground">{rows.length}</span>
					</p>
					<Button
						type="button"
						size="xs"
						variant="outline"
						disabled={busy || loading}
						onclick={selectNewRows}
					>
						{adminStrings.driveImportSelectNew}
					</Button>
					<Button
						type="button"
						size="xs"
						variant="ghost"
						disabled={busy || loading}
						onclick={clearSelection}
					>
						{adminStrings.driveImportClearSelection}
					</Button>
				</div>

				<p class="text-[11px] text-muted-foreground">{adminStrings.driveImportConflictHint}</p>

				<div class="overflow-x-auto rounded-lg border border-border/60">
					<table class="w-full min-w-[720px] text-xs">
						<thead class="bg-muted/40 text-left text-[11px] text-muted-foreground">
							<tr>
								<th class="w-8 p-2"></th>
								<th class="w-20 p-2">{adminStrings.driveImportTableChapter}</th>
								<th class="p-2">{adminStrings.driveImportTableTitle}</th>
								<th class="p-2">{adminStrings.driveImportTableFile}</th>
								<th class="w-36 p-2">{adminStrings.driveImportTableAction}</th>
							</tr>
						</thead>
						<tbody>
							{#each rows as row (row.fileId)}
								{@const parsed = parseChapterNumber(row.chapterNumberText)}
								{@const conflict = parsed !== null ? existingByNumber.get(parsed) : undefined}
								{@const tooLarge = row.size > audioMaxBytes}
								<tr class="border-t border-border/50 align-top">
									<td class="p-2">
										<input
											type="checkbox"
											class="mt-1 h-4 w-4 rounded border-input accent-primary"
											aria-label={adminStrings.driveImportSelectAria + ': ' + row.name}
											bind:checked={row.enabled}
											disabled={busy || tooLarge || parsed === null}
										/>
									</td>
									<td class="p-2">
										<Input
											value={row.chapterNumberText}
											oninput={(event) =>
												handleChapterNumberInput(
													row,
													(event.currentTarget as HTMLInputElement).value
												)}
											aria-label={adminStrings.driveImportNumberAria}
											aria-invalid={parsed === null || undefined}
											disabled={busy}
											inputmode="numeric"
											class="h-8 w-16 font-mono text-xs"
										/>
									</td>
									<td class="p-2">
										<Input
											value={conflict ? conflict.title : row.title}
											oninput={(event) => {
												if (!conflict) row.title = (event.currentTarget as HTMLInputElement).value;
											}}
											aria-label={adminStrings.driveImportTitleAria}
											placeholder={adminStrings.driveImportTitlePlaceholder}
											maxlength={DRIVE_IMPORT_TITLE_MAX}
											disabled={busy || Boolean(conflict)}
											class="h-8 min-w-[220px] text-xs"
										/>
									</td>
									<td class="p-2">
										<p class="max-w-[280px] text-[11px] leading-snug break-words">{row.name}</p>
										<p class="mt-0.5 text-[11px] text-muted-foreground">
											{formatBytes(row.size)}
											{#if tooLarge}
												<span class="text-destructive">
													· {adminStrings.driveImportFileTooLarge}</span
												>
											{/if}
										</p>
									</td>
									<td class="p-2">
										{#if parsed === null}
											<span class="text-[11px] text-destructive">
												{adminStrings.driveImportErrorNumber}
											</span>
										{:else if conflict}
											<Badge
												variant="outline"
												class="text-[10px] text-amber-600 dark:text-amber-400"
											>
												{adminStrings.driveImportActionUpdate}
											</Badge>
										{:else}
											<Badge variant="secondary" class="text-[10px]">
												{adminStrings.driveImportActionNew}
											</Badge>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
					<p
						class={selectedBytes > DRIVE_IMPORT_MAX_TOTAL_BYTES
							? 'text-destructive'
							: 'text-muted-foreground'}
					>
						{adminStrings.driveImportSelectedPrefix}
						{selectedCount} · {formatBytes(selectedBytes)}
					</p>
					<p class="text-[11px] text-muted-foreground">
						до {formatBytes(audioMaxBytes)} на файл · до {formatBytes(DRIVE_IMPORT_MAX_TOTAL_BYTES)} на
						импорт
					</p>
				</div>
			{/if}
		{/if}

		{#if submitError}
			<div
				class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{submitError}</span>
			</div>
		{/if}

		{#if job}
			<div class="space-y-2 rounded-lg border border-border/60 p-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<p class="text-sm font-semibold">{adminStrings.driveImportJobTitle}</p>
					<span class="font-mono text-[11px] text-muted-foreground">
						{formatBytes(job.bytesDone)} / {formatBytes(job.totalBytes)}
					</span>
				</div>
				<div class="h-2 w-full overflow-hidden rounded-full bg-muted">
					<div
						class="h-full rounded-full bg-primary transition-all"
						style={`width: ${progressPercent}%`}
					></div>
				</div>
				{#if job.error}
					<p class="text-xs text-destructive">{job.error}</p>
				{/if}
				<ul class="space-y-1.5">
					{#each job.items as item (item.fileId)}
						<li class="rounded-md border border-border/50 p-2">
							<div class="flex items-center justify-between gap-2">
								<span class="min-w-0 truncate text-xs font-medium">{item.title}</span>
								<span
									class={item.status === 'failed'
										? 'shrink-0 text-[11px] text-destructive'
										: 'shrink-0 text-[11px] text-muted-foreground'}
								>
									{itemStatusLabel(item.status)}
								</span>
							</div>
							<div
								class="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
							>
								<span class="min-w-0 truncate">{item.name}</span>
								<span class="shrink-0 font-mono">
									{formatBytes(item.bytesDone)} / {formatBytes(item.size)}
								</span>
							</div>
							{#if item.error}
								<p class="mt-1 text-[11px] text-destructive">{item.error}</p>
							{/if}
						</li>
					{/each}
				</ul>
				{#if jobActive}
					<p class="text-[11px] text-muted-foreground">{adminStrings.driveImportJobRunning}</p>
				{/if}
			</div>
		{/if}

		<div class="flex flex-wrap items-center justify-between gap-2">
			<Button
				size="sm"
				class="gap-1.5"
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
