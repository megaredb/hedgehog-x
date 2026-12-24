<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { dirtyForm, notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import {
		Archive,
		ArrowUpToLine,
		Check,
		Copy,
		FolderOpen,
		Plus,
		RefreshCw,
		Send,
		Trash2,
		TriangleAlert,
		Upload,
		X
	} from '@lucide/svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { formatBytes } from '$lib/shared/lib/utils';
	import { getMediaUrlCandidates, resolveMediaUrl } from '$lib/shared/lib/utils';
	import { buildTelegramAnnouncement } from '$lib/shared/lib/admin-content-helpers';
	import type {
		AdminArchiveTrack,
		AdminAudioVersion,
		AdminChapter,
		AdminChapterOption
	} from '$lib/features/admin/ui/content/types';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		chapter?: AdminChapter | null;
		bookId?: string;
		bookTitle?: string;
		volumeId: string;
		volumeLabel?: string;
		volumeName?: string;
		volumeTitle: string;
		tracks: AdminArchiveTrack[];
		audioVersions: AdminAudioVersion[];
		chapters?: AdminChapterOption[];
		onClose: () => void;
		onSaved: (chapterId: string) => void;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let {
		chapter = null,
		bookId = '',
		bookTitle = '',
		volumeId,
		volumeLabel = '',
		volumeName = '',
		volumeTitle,
		tracks,
		audioVersions,
		chapters = [],
		onClose,
		onSaved,
		onToast
	}: Props = $props();

	let open = $state(true);
	let pendingSave = $state(false);
	let saveError = $state('');
	let chapterNumberValue = $state<number | string>(untrack(() => chapter?.chapterNumber ?? 1));
	let chapterTitleValue = $state(untrack(() => chapter?.title ?? ''));
	let parentChapterIdValue = $state(untrack(() => chapter?.parentChapterId ?? ''));
	let partOrderValue = $state<number | string>(
		untrack(() => chapter?.partOrder ?? (chapter?.parentChapterId ? 2 : 1))
	);
	let durationValue = $state<number>(untrack(() => chapter?.durationSeconds ?? 0));
	let audioSizeBytesValue = $state<number | null>(untrack(() => chapter?.audioSizeBytes ?? null));
	let detectingDuration = $state(false);
	let published = $state(untrack(() => chapter?.published ?? false));
	let audioUrlValue = $state(untrack(() => chapter?.audioUrl ?? ''));
	let chapterAudioPickerOpen = $state(false);
	let audioPreview = $derived(audioUrlValue ? resolveMediaUrl(audioUrlValue) : '');
	let loadedChapterKey = $state('');

	let showTelegramBuilder = $state(false);
	let customTelegramText = $state<string | null>(null);
	let copiedTelegram = $state(false);

	let showArchiveForm = $state(false);
	let archiveTitle = $state(untrack(() => chapter?.title ?? ''));
	let archiveVersionId = $state('old');
	let archiveAudioUrl = $state('');
	let archiveTelegramPostUrl = $state('');
	let archiveDurationValue = $state<number>(untrack(() => chapter?.durationSeconds ?? 0));
	let archiveAudioSizeBytes = $state<number | null>(untrack(() => chapter?.audioSizeBytes ?? null));
	let archiveAudioPickerOpen = $state(false);
	let archiveError = $state('');
	let archivePending = $state(false);
	let promoteConfirmId = $state<string | null>(null);
	let deleteConfirmId = $state<string | null>(null);
	let deleteConfirmChecked = $state(false);

	const isEditing = $derived(Boolean(chapter));
	const parentOptions = $derived(
		chapters.filter((item) => item.id !== chapter?.id && !item.parentChapterId)
	);
	const versionsById = $derived(
		new Map(audioVersions.map((version) => [version.id, version] as const))
	);
	const versionOptions = $derived.by(() => {
		const options = audioVersions
			.filter((version) => version.id !== 'default')
			.map((version) => ({ id: version.id, label: version.label }));
		if (!options.some((option) => option.id === 'old')) {
			options.unshift({ id: 'old', label: adminStrings.chapterOldVersionLabel });
		}
		return options;
	});

	const canonicalChapterUrl = $derived.by(() => {
		if (!bookId || !volumeId) return '';
		const origin = typeof window !== 'undefined' ? window.location.origin : '';
		const base = `${origin}/books/${bookId}/${volumeId}`;
		return chapter?.id ? `${base}?chapter=${encodeURIComponent(chapter.id)}` : base;
	});

	const generatedTelegramPost = $derived(
		buildTelegramAnnouncement({
			bookTitle,
			volumeLabel,
			volumeTitle: volumeName,
			chapterNumber: Number(chapterNumberValue) || 0,
			chapterTitle: chapterTitleValue,
			durationSeconds: durationValue,
			chapterUrl: canonicalChapterUrl
		})
	);

	const telegramPostText = $derived(customTelegramText ?? generatedTelegramPost);

	$effect(() => {
		const key = (chapter?.id ?? 'new') + ':' + (chapter?.audioUrl ?? '');
		if (key === loadedChapterKey) return;
		loadedChapterKey = key;
		chapterNumberValue = chapter?.chapterNumber ?? 1;
		chapterTitleValue = chapter?.title ?? '';
		parentChapterIdValue = chapter?.parentChapterId ?? '';
		partOrderValue = chapter?.partOrder ?? (chapter?.parentChapterId ? 2 : 1);
		durationValue = chapter?.durationSeconds ?? 0;
		audioSizeBytesValue = chapter?.audioSizeBytes ?? null;
		published = chapter?.published ?? false;
		archiveTitle = chapter?.title ?? '';
		archiveDurationValue = chapter?.durationSeconds ?? 0;
		archiveAudioSizeBytes = chapter?.audioSizeBytes ?? null;
		audioUrlValue = chapter?.audioUrl ?? '';
		archiveAudioUrl = '';
		archiveTelegramPostUrl = '';
		customTelegramText = null;
		copiedTelegram = false;
		chapterAudioPickerOpen = false;
		archiveAudioPickerOpen = false;
	});

	function versionLabel(versionId: string): string {
		const version = versionsById.get(versionId);
		if (version) return version.label;
		return versionId === 'old' ? adminStrings.chapterOldVersionLabel : versionId;
	}

	function rangeLabel(track: AdminArchiveTrack): string {
		return track.chapterStart === track.chapterEnd
			? adminStrings.chapterRangeSinglePrefix + track.chapterStart
			: adminStrings.chapterRangeMultiPrefix + track.chapterStart + '–' + track.chapterEnd;
	}

	function formatDate(value: Date | string | null): string {
		if (!value) return '';
		const date = value instanceof Date ? value : new Date(value);
		if (Number.isNaN(date.getTime())) return '';
		return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' });
	}

	function fileName(url: string): string {
		if (!url) return '—';
		try {
			const parsed = new URL(url, 'http://local');
			const name = decodeURIComponent(parsed.pathname.split('/').pop() ?? '');
			return name || url;
		} catch {
			return url;
		}
	}

	function probeAudioDuration(url: string, onResolved: (seconds: number) => void) {
		const candidates = getMediaUrlCandidates(url);
		if (candidates.length === 0) return;

		let index = 0;
		detectingDuration = true;

		const tryNext = () => {
			if (index >= candidates.length) {
				detectingDuration = false;
				return;
			}
			const candidate = candidates[index++];
			const audio = new Audio();
			audio.preload = 'metadata';
			const cleanup = () => {
				audio.removeEventListener('loadedmetadata', onLoaded);
				audio.removeEventListener('error', onError);
				audio.src = '';
			};
			const onLoaded = () => {
				const dur = audio.duration;
				cleanup();
				if (Number.isFinite(dur) && dur > 0) {
					onResolved(Math.round(dur * 1000) / 1000);
					detectingDuration = false;
				} else {
					tryNext();
				}
			};
			const onError = () => {
				cleanup();
				tryNext();
			};
			audio.addEventListener('loadedmetadata', onLoaded);
			audio.addEventListener('error', onError);
			audio.src = candidate;
		};

		tryNext();
	}

	function selectChapterAudio(file: MediaLibraryFile) {
		audioUrlValue = file.url;
		audioSizeBytesValue = file.size > 0 ? file.size : null;
		notifyAutosave(chapterFormEl);
		probeAudioDuration(file.url, (seconds) => {
			durationValue = seconds;
			notifyAutosave(chapterFormEl);
		});
	}

	function selectArchiveAudio(file: MediaLibraryFile) {
		archiveAudioUrl = file.url;
		archiveAudioSizeBytes = file.size > 0 ? file.size : null;
		probeAudioDuration(file.url, (seconds) => {
			archiveDurationValue = seconds;
		});
	}

	async function copyTelegramAnnouncement() {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(telegramPostText);
			copiedTelegram = true;
			onToast('success', adminStrings.chapterTelegramCopied);
			setTimeout(() => {
				copiedTelegram = false;
			}, 2000);
		} catch {
			onToast('error', adminStrings.chapterTelegramCopyError);
		}
	}

	let chapterFormEl = $state<HTMLFormElement | null>(null);
	let dirtySave = $state(false);
	let justSaved = $state(false);
	let confirmDiscardOpen = $state(false);

	const submitSave: SubmitFunction = () => {
		pendingSave = true;
		saveError = '';
		return async ({ result, update }) => {
			pendingSave = false;
			if (result.type === 'success') {
				const data = result.data as { chapterId?: string } | undefined;
				await preserveScroll(() => update({ reset: false }));
				dirtySave = false;
				if (isEditing) {
					justSaved = true;
					onToast('success', adminStrings.chapterSaved);
					return;
				}
				open = false;
				onToast('success', adminStrings.chapterCreated);
				onSaved(data?.chapterId ?? chapter?.id ?? '');
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				saveError = data?.error ?? adminStrings.chapterSaveError;
				onToast('error', saveError);
				await preserveScroll(() => update({ reset: false }));
				if (!audioUrlValue && /аудио/i.test(saveError)) {
					requestAnimationFrame(() => document.getElementById('chapter-audio-picker')?.focus());
				}
			} else {
				saveError = adminStrings.serverRetryError;
			}
		};
	};

	const submitArchiveAdd: SubmitFunction = () => {
		archivePending = true;
		archiveError = '';
		return async ({ result, update }) => {
			archivePending = false;
			if (result.type === 'success') {
				archiveAudioUrl = '';
				archiveTelegramPostUrl = '';
				archiveAudioSizeBytes = null;
				await preserveScroll(() => update({ reset: false }));
				showArchiveForm = false;
				onToast('success', adminStrings.chapterArchiveAdded);
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				archiveError = data?.error ?? adminStrings.chapterArchiveAddError;
				await preserveScroll(() => update({ reset: false }));
			} else {
				archiveError = adminStrings.serverRetryError;
			}
		};
	};

	function makeArchiveAction(successText: string): SubmitFunction {
		return () => {
			archivePending = true;
			archiveError = '';
			return async ({ result, update }) => {
				archivePending = false;
				if (result.type === 'success') {
					promoteConfirmId = null;
					deleteConfirmId = null;
					deleteConfirmChecked = false;
					await preserveScroll(() => update({ reset: false }));
					onToast('success', successText);
				} else if (result.type === 'failure') {
					const data = result.data as { error?: string } | undefined;
					archiveError = data?.error ?? adminStrings.chapterArchiveUpdateError;
					await preserveScroll(() => update({ reset: false }));
				} else {
					archiveError = adminStrings.serverRetryError;
				}
			};
		};
	}

	const promoteEnhance = makeArchiveAction(adminStrings.chapterArchivePromoted);
	const deleteEnhance = makeArchiveAction(adminStrings.chapterArchiveDeleted);
	const updateTelegramEnhance = makeArchiveAction(adminStrings.chapterArchiveTelegramSaved);

	function promoteDisabled(track: AdminArchiveTrack): boolean {
		return track.chapterStart !== track.chapterEnd || track.audioUrl === (chapter?.audioUrl ?? '');
	}

	function promoteTitle(track: AdminArchiveTrack): string {
		if (track.chapterStart !== track.chapterEnd) return adminStrings.chapterPromoteDisabledCombined;
		if (track.audioUrl === (chapter?.audioUrl ?? ''))
			return adminStrings.chapterPromoteDisabledSame;
		return adminStrings.chapterPromoteTitle;
	}

	function forceClose() {
		dirtySave = false;
		confirmDiscardOpen = false;
		open = false;
		onClose();
	}

	function close() {
		if (isEditing && dirtySave && !pendingSave) {
			confirmDiscardOpen = true;
			return;
		}
		forceClose();
	}
</script>

<BaseModal
	bind:open
	title={isEditing
		? adminStrings.chapterRangeSinglePrefix + chapter?.chapterNumber + ' · ' + chapter?.title
		: adminStrings.chapterNewTitle}
	description={volumeTitle}
	widthClass="sm:max-w-3xl"
	onClose={close}
>
	<div class="min-h-0 space-y-5 pr-1">
		{#if saveError}
			<div
				id="chapter-save-error"
				class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{saveError}</span>
			</div>
		{/if}

		<form
			bind:this={chapterFormEl}
			method="POST"
			action="?/chapterSave"
			enctype="multipart/form-data"
			use:enhance={submitSave}
			use:dirtyForm={{
				enabled: isEditing,
				onDirtyChange: (v) => {
					dirtySave = v;
					if (v) justSaved = false;
				}
			}}
			class="space-y-4"
		>
			<input type="hidden" name="volumeId" value={volumeId} />
			<input type="hidden" name="published" value={String(published)} />
			<input type="hidden" name="durationSeconds" value={durationValue} />
			<input type="hidden" name="audioSizeBytes" value={audioSizeBytesValue ?? ''} />
			{#if isEditing}
				<input type="hidden" name="id" value={chapter?.id ?? ''} />
			{/if}

			<div class="grid gap-3 sm:grid-cols-4">
				<div class="space-y-1.5">
					<Label for="chapter-number" class="text-xs">{adminStrings.chapterNumberLabel}</Label>
					<Input
						id="chapter-number"
						name="chapterNumber"
						type="number"
						min="0"
						required
						bind:value={chapterNumberValue}
						class="font-mono text-xs"
					/>
				</div>
				<div class="space-y-1.5 sm:col-span-3">
					<Label for="chapter-title" class="text-xs">{adminStrings.chapterTitleLabel}</Label>
					<Input
						id="chapter-title"
						name="title"
						required
						maxlength={255}
						bind:value={chapterTitleValue}
						placeholder={adminStrings.chapterTitlePlaceholder}
					/>
				</div>
				<div class="space-y-1.5 sm:col-span-4">
					<Label for="chapter-telegram" class="text-xs">{adminStrings.chapterTelegramLabel}</Label>
					<Input
						id="chapter-telegram"
						name="telegramPostUrl"
						defaultValue={chapter?.telegramPostUrl ?? ''}
						placeholder="https://t.me/..."
						class="text-xs"
					/>
				</div>
				<div class="space-y-1.5 sm:col-span-4">
					<Label for="chapter-parent" class="text-xs">{adminStrings.chapterParentLabel}</Label>
					<select
						id="chapter-parent"
						name="parentChapterId"
						bind:value={parentChapterIdValue}
						onchange={() => {
							partOrderValue = parentChapterIdValue
								? Number(partOrderValue) < 2
									? 2
									: partOrderValue
								: 1;
						}}
						class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
					>
						<option value="">{adminStrings.chapterStandaloneOption}</option>
						{#each parentOptions as option (option.id)}
							<option value={option.id}>
								{adminStrings.chapterParentOptionPrefix}{option.chapterNumber}. {option.title}
							</option>
						{/each}
					</select>
					<p class="text-[11px] text-muted-foreground">
						{adminStrings.chapterParentHint}
					</p>
					<div class="space-y-1.5">
						<Label for="chapter-part-order" class="text-xs"
							>{adminStrings.chapterPartOrderLabel}</Label
						>
						<Input
							id="chapter-part-order"
							name="partOrder"
							type="number"
							min="1"
							bind:value={partOrderValue}
							class="font-mono text-xs"
						/>
						<p class="text-[11px] text-muted-foreground">
							{adminStrings.chapterPartOrderHint}
						</p>
					</div>
				</div>
			</div>

			<label
				class="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 p-3 text-xs"
			>
				<span class="font-medium">{adminStrings.chapterPublishedLabel}</span>
				<Switch bind:checked={published} aria-label={adminStrings.chapterPublishedAria} />
			</label>

			<div class="space-y-3 rounded-lg border border-border/50 bg-muted/20 p-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<p class="text-xs font-semibold">{adminStrings.chapterCurrentAudioTitle}</p>
					<div
						class="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground"
					>
						<span>
							{#if detectingDuration}
								{adminStrings.chapterDetectingDuration}
							{:else if durationValue > 0}
								{formatDuration(durationValue)}
							{:else}
								{adminStrings.chapterDurationUnknown}
							{/if}
						</span>
						{#if audioSizeBytesValue && audioSizeBytesValue > 0}
							<span>· {formatBytes(audioSizeBytesValue)}</span>
						{/if}
						{#if audioUrlValue}
							<Button
								type="button"
								size="xs"
								variant="ghost"
								class="h-6 gap-1 px-1.5 text-[11px]"
								disabled={detectingDuration}
								onclick={() =>
									probeAudioDuration(audioUrlValue, (seconds) => {
										durationValue = seconds;
										notifyAutosave(chapterFormEl);
									})}
								title={adminStrings.chapterRecalculateTitle}
							>
								<RefreshCw class="h-3 w-3 {detectingDuration ? 'animate-spin' : ''}" />
								{adminStrings.chapterRecalculateBtn}
							</Button>
						{/if}
					</div>
				</div>

				{#if audioPreview}
					<audio
						class="w-full"
						controls
						preload="none"
						src={audioPreview}
						aria-label={adminStrings.chapterCurrentAudioAria}
					></audio>
					<p class="truncate font-mono text-[11px] text-muted-foreground">
						{fileName(audioUrlValue)}
					</p>
				{/if}
				<input type="hidden" name="audioUrl" value={audioUrlValue} />
				<div class="flex flex-wrap items-center gap-2">
					<Button
						id="chapter-audio-picker"
						type="button"
						size="sm"
						variant="outline"
						class="gap-1.5"
						aria-invalid={saveError && !audioUrlValue ? true : undefined}
						aria-describedby={saveError && !audioUrlValue ? 'chapter-save-error' : undefined}
						onclick={() => (chapterAudioPickerOpen = true)}
					>
						<FolderOpen class="h-3.5 w-3.5" />
						{audioUrlValue ? adminStrings.chapterReplaceAudioR2 : adminStrings.chapterSelectAudioR2}
					</Button>
					{#if audioUrlValue}
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onclick={() => {
								audioUrlValue = '';
								audioSizeBytesValue = null;
								notifyAutosave(chapterFormEl);
							}}>{adminStrings.chapterRemoveAudioBtn}</Button
						>
					{/if}
				</div>
				<p class="text-[11px] text-muted-foreground">
					{adminStrings.chapterAudioRequiredHint}
				</p>
			</div>

			{#if isEditing}
				<AdminFormSaveBar dirty={dirtySave} pending={pendingSave} {justSaved}>
					{#snippet extraActions()}
						<Button type="button" variant="outline" size="sm" onclick={close}>
							{strings.common.close}
						</Button>
					{/snippet}
				</AdminFormSaveBar>
			{:else}
				<div class="flex flex-wrap items-center gap-2">
					<Button type="submit" disabled={pendingSave}>
						{pendingSave ? adminStrings.bookCreating : adminStrings.chapterCreateBtn}
					</Button>
					<Button type="button" variant="outline" onclick={close}>
						{strings.common.cancel}
					</Button>
				</div>
			{/if}
		</form>

		<div class="space-y-2.5 rounded-lg border border-border/50 bg-muted/10 p-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-1.5 text-xs font-semibold">
					<Send class="h-3.5 w-3.5 text-info-500" />
					<span>{adminStrings.chapterTelegramAnnouncementTitle}</span>
				</div>
				<Button
					type="button"
					size="xs"
					variant="ghost"
					onclick={() => (showTelegramBuilder = !showTelegramBuilder)}
				>
					{showTelegramBuilder
						? adminStrings.chapterTelegramHideBtn
						: adminStrings.chapterTelegramBuildBtn}
				</Button>
			</div>
			{#if showTelegramBuilder}
				<Textarea
					rows={5}
					value={telegramPostText}
					oninput={(event) => {
						customTelegramText = (event.currentTarget as HTMLTextAreaElement).value;
					}}
					class="font-mono text-xs"
				/>
				<div class="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						size="sm"
						variant="secondary"
						class="gap-1.5"
						onclick={copyTelegramAnnouncement}
					>
						{#if copiedTelegram}
							<Check class="h-3.5 w-3.5 text-success-500" />
							{adminStrings.chapterTelegramCopiedBtn}
						{:else}
							<Copy class="h-3.5 w-3.5" />
							{adminStrings.chapterTelegramCopyBtn}
						{/if}
					</Button>
					{#if customTelegramText !== null}
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onclick={() => (customTelegramText = null)}
						>
							{adminStrings.chapterTelegramResetBtn}
						</Button>
					{/if}
				</div>
			{/if}
		</div>

		{#if isEditing && chapter}
			<div class="space-y-3 border-t border-border/50 pt-4">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<p class="flex items-center gap-1.5 text-sm font-semibold">
							<Archive class="h-4 w-4 text-warning-500" />
							{adminStrings.chapterArchiveTitle}
							<span class="font-mono text-xs text-muted-foreground">({tracks.length})</span>
						</p>
						<p class="mt-0.5 text-[11px] text-muted-foreground">
							{adminStrings.chapterArchiveHint}
						</p>
					</div>
					<Button
						size="sm"
						variant={showArchiveForm ? 'secondary' : 'outline'}
						class="gap-1.5"
						onclick={() => (showArchiveForm = !showArchiveForm)}
					>
						{#if showArchiveForm}
							<X class="h-3.5 w-3.5" />
							{adminStrings.chapterArchiveHideForm}
						{:else}
							<Plus class="h-3.5 w-3.5" />
							{adminStrings.chapterArchiveAddVersionBtn}
						{/if}
					</Button>
				</div>

				{#if archiveError}
					<div
						class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
						role="alert"
					>
						<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
						<span>{archiveError}</span>
					</div>
				{/if}

				{#if tracks.length === 0}
					<p
						class="rounded-lg border border-dashed border-border/60 px-3 py-5 text-center text-xs text-muted-foreground"
					>
						{adminStrings.chapterArchiveEmpty}
					</p>
				{:else}
					<ul class="space-y-3">
						{#each tracks as track (track.id)}
							{@const isCombined = track.chapterStart !== track.chapterEnd}
							{@const isSameFile = track.audioUrl === chapter.audioUrl}
							<li class="rounded-lg border border-border/50 p-3">
								<div class="flex flex-wrap items-start justify-between gap-2">
									<div class="min-w-0">
										<div class="flex flex-wrap items-center gap-1.5">
											<Badge variant="secondary" class="gap-1">
												<Archive class="h-3 w-3" />
												{versionLabel(track.versionId)}
											</Badge>
											<span class="font-mono text-[11px] text-muted-foreground">
												{rangeLabel(track)}
											</span>
											{#if isCombined}
												<Badge
													variant="outline"
													class="text-[10px] text-warning-600 dark:text-warning-400"
												>
													{adminStrings.chapterArchiveCombinedBadge}
												</Badge>
											{/if}
											{#if isSameFile}
												<Badge variant="outline" class="text-[10px]"
													>{adminStrings.chapterArchiveSameFileBadge}</Badge
												>
											{/if}
										</div>
										<p class="mt-1 truncate text-sm font-medium">{track.title}</p>
										<p class="mt-0.5 text-[11px] text-muted-foreground">
											{formatDuration(track.durationSeconds)}
											{#if track.audioSizeBytes && track.audioSizeBytes > 0}
												· {formatBytes(track.audioSizeBytes)}
											{/if}
											{#if track.createdAt}
												{adminStrings.chapterArchiveAddedAtPrefix}{formatDate(track.createdAt)}
											{/if}
										</p>
									</div>
									<div class="flex flex-wrap items-center gap-1.5">
										{#if promoteConfirmId === track.id}
											<form
												method="POST"
												action="?/audioPromote"
												use:enhance={promoteEnhance}
												class="flex items-center gap-1"
											>
												<input type="hidden" name="id" value={track.id} />
												<Button type="submit" size="xs" disabled={archivePending}
													>{adminStrings.chapterArchivePromoteConfirmYes}</Button
												>
												<Button
													type="button"
													size="xs"
													variant="ghost"
													onclick={() => (promoteConfirmId = null)}
												>
													{adminStrings.chapterArchivePromoteConfirmNo}
												</Button>
											</form>
										{:else}
											<Button
												size="sm"
												variant="outline"
												class="gap-1.5"
												disabled={promoteDisabled(track) || archivePending}
												title={promoteTitle(track)}
												onclick={() => (promoteConfirmId = track.id)}
											>
												<ArrowUpToLine class="h-3.5 w-3.5" />
												{adminStrings.chapterArchivePromoteBtn}
											</Button>
										{/if}

										{#if deleteConfirmId === track.id}
											<form
												method="POST"
												action="?/audioDelete"
												use:enhance={deleteEnhance}
												class="flex flex-col items-end gap-1.5"
											>
												<input type="hidden" name="id" value={track.id} />
												<label
													class="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground"
												>
													<input
														type="checkbox"
														bind:checked={deleteConfirmChecked}
														class="h-3.5 w-3.5 rounded border-input accent-destructive"
													/>
													{adminStrings.chapterArchiveDeleteConfirmCheck}
												</label>
												<div class="flex items-center gap-1">
													<Button
														type="submit"
														size="xs"
														variant="destructive"
														disabled={archivePending || !deleteConfirmChecked}
													>
														{strings.common.delete}
													</Button>
													<Button
														type="button"
														size="xs"
														variant="ghost"
														onclick={() => {
															deleteConfirmId = null;
															deleteConfirmChecked = false;
														}}
													>
														{strings.common.cancel}
													</Button>
												</div>
											</form>
										{:else}
											<Button
												size="icon-sm"
												variant="ghost"
												class="text-muted-foreground hover:text-destructive"
												title={adminStrings.chapterArchiveDeleteTitle}
												aria-label={adminStrings.chapterArchiveDeleteAriaPrefix + track.title}
												disabled={archivePending}
												onclick={() => {
													deleteConfirmId = track.id;
													deleteConfirmChecked = false;
												}}
											>
												<Trash2 class="h-3.5 w-3.5" />
											</Button>
										{/if}
									</div>
								</div>
								<div class="mt-2 rounded-md bg-muted/20 p-2">
									<audio
										class="w-full"
										controls
										preload="none"
										src={resolveMediaUrl(track.audioUrl)}
										aria-label={adminStrings.chapterArchiveAudioAriaPrefix + track.title}
									></audio>
								</div>
								<form
									method="POST"
									action="?/audioUpdate"
									use:enhance={updateTelegramEnhance}
									class="mt-2 flex flex-wrap items-end gap-2"
								>
									<input type="hidden" name="id" value={track.id} />
									<div class="min-w-0 flex-1 space-y-1">
										<Label class="text-[11px]">{adminStrings.chapterTelegramLabel}</Label>
										<Input
											name="telegramPostUrl"
											type="url"
											value={track.telegramPostUrl ?? ''}
											maxlength={1024}
											placeholder="https://t.me/..."
											class="h-8 text-xs"
										/>
									</div>
									<Button type="submit" size="xs" variant="outline" disabled={archivePending}>
										{strings.common.save}
									</Button>
								</form>
							</li>
						{/each}
					</ul>
				{/if}

				{#if showArchiveForm}
					<div class="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-3">
						<p class="text-sm font-semibold">{adminStrings.chapterArchiveAddFormTitle}</p>
						<form
							method="POST"
							action="?/audioAdd"
							enctype="multipart/form-data"
							use:enhance={submitArchiveAdd}
							class="space-y-3"
						>
							<input type="hidden" name="chapterId" value={chapter.id} />
							<input type="hidden" name="durationSeconds" value={archiveDurationValue} />
							<input type="hidden" name="audioSizeBytes" value={archiveAudioSizeBytes ?? ''} />
							<div class="grid gap-3 sm:grid-cols-2">
								<div class="space-y-1.5 sm:col-span-2">
									<Label for="archive-title" class="text-xs"
										>{adminStrings.chapterArchiveTitleLabel}</Label
									>
									<Input
										id="archive-title"
										name="title"
										required
										bind:value={archiveTitle}
										class="text-sm"
									/>
								</div>
								<div class="space-y-1.5 sm:col-span-2">
									<Label for="archive-version" class="text-xs"
										>{adminStrings.chapterArchiveKindLabel}</Label
									>
									{#if versionOptions.length < 3}
										<div
											class="flex flex-wrap gap-1 rounded-md border border-input bg-muted/40 p-0.5"
											role="group"
											aria-label={adminStrings.chapterArchiveKindLabel}
										>
											{#each versionOptions as option (option.id)}
												<button
													type="button"
													aria-pressed={archiveVersionId === option.id}
													class="rounded px-2 py-1.5 text-xs font-medium transition-colors {archiveVersionId ===
													option.id
														? 'bg-background text-foreground shadow-xs'
														: 'text-muted-foreground hover:text-foreground'}"
													onclick={() => (archiveVersionId = option.id)}
												>
													{option.label}
												</button>
											{/each}
										</div>
										<input type="hidden" name="versionId" value={archiveVersionId} />
									{:else}
										<select
											id="archive-version"
											name="versionId"
											bind:value={archiveVersionId}
											class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
										>
											{#each versionOptions as option (option.id)}
												<option value={option.id}>{option.label}</option>
											{/each}
										</select>
									{/if}
								</div>
								<div class="space-y-1.5 sm:col-span-2">
									<Label for="archive-telegram" class="text-xs">
										{adminStrings.chapterTelegramLabel}
									</Label>
									<Input
										id="archive-telegram"
										name="telegramPostUrl"
										type="url"
										bind:value={archiveTelegramPostUrl}
										maxlength={1024}
										placeholder="https://t.me/..."
										class="text-xs"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="archive-start" class="text-xs"
										>{adminStrings.chapterArchiveStartLabel}</Label
									>
									<Input
										id="archive-start"
										name="chapterStart"
										type="number"
										min="0"
										required
										value={chapter.chapterNumber}
										class="font-mono text-xs"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="archive-end" class="text-xs"
										>{adminStrings.chapterArchiveEndLabel}</Label
									>
									<Input
										id="archive-end"
										name="chapterEnd"
										type="number"
										min="0"
										required
										value={chapter.chapterNumber}
										class="font-mono text-xs"
									/>
								</div>
								<div class="space-y-1.5 sm:col-span-2">
									<input type="hidden" name="audioUrl" value={archiveAudioUrl} />
									<div class="flex flex-wrap items-center gap-2">
										<Button
											type="button"
											size="sm"
											variant="outline"
											class="gap-1.5"
											onclick={() => (archiveAudioPickerOpen = true)}
										>
											<FolderOpen class="h-3.5 w-3.5" />
											{archiveAudioUrl
												? adminStrings.chapterReplaceAudioR2
												: adminStrings.chapterSelectAudioR2}
										</Button>
										{#if archiveAudioUrl}
											<Button
												type="button"
												size="sm"
												variant="ghost"
												onclick={() => {
													archiveAudioUrl = '';
													archiveAudioSizeBytes = chapter.audioSizeBytes ?? null;
													archiveDurationValue = chapter.durationSeconds;
												}}>{adminStrings.chapterRemoveAudioBtn}</Button
											>
										{/if}
									</div>
									<p class="text-[11px] text-muted-foreground">
										{archiveAudioUrl
											? `${fileName(archiveAudioUrl)} · ${formatDuration(archiveDurationValue)}${archiveAudioSizeBytes ? ' · ' + formatBytes(archiveAudioSizeBytes) : ''}`
											: `${adminStrings.chapterArchiveUseCurrentHintPrefix}${formatDuration(chapter.durationSeconds)})`}
									</p>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Button type="submit" size="sm" class="gap-1.5" disabled={archivePending}>
									<Upload class="h-3.5 w-3.5" />
									{archivePending ? strings.common.saving : adminStrings.chapterArchiveSaveBtn}
								</Button>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									onclick={() => (showArchiveForm = false)}
								>
									{strings.common.cancel}
								</Button>
							</div>
						</form>
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<R2FilePicker bind:open={chapterAudioPickerOpen} type="audio" onSelect={selectChapterAudio} />
	<R2FilePicker bind:open={archiveAudioPickerOpen} type="audio" onSelect={selectArchiveAudio} />
</BaseModal>

<ConfirmModal
	bind:open={confirmDiscardOpen}
	title="Есть несохранённые изменения"
	description="Закрыть окно без сохранения внесённых изменений?"
	confirmLabel="Закрыть без сохранения"
	cancelLabel="Продолжить редактирование"
	destructive={true}
	onConfirm={forceClose}
	onCancel={() => (confirmDiscardOpen = false)}
/>
