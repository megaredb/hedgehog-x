<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { Alert } from '$lib/shared/ui/alert';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { dirtyForm, notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { buildTelegramAnnouncement } from '$lib/shared/lib/admin-content-helpers';
	import type {
		AdminArchiveTrack,
		AdminAudioVersion,
		AdminChapter,
		AdminChapterOption
	} from '$lib/features/admin/ui/content/types';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import {
		buildChapterCanonicalUrl,
		buildParentChapterOptions,
		chapterDialogValues,
		ChapterMainFields,
		ChapterAudioPanel,
		ChapterTelegramAnnouncement,
		ChapterArchiveSection
	} from '$lib/features/admin/ui/content/chapter-parts';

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
	let chapterFormEl = $state<HTMLFormElement | null>(null);
	let dirtySave = $state(false);
	let justSaved = $state(false);
	let confirmDiscardOpen = $state(false);
	let loadedChapterKey = $state('');

	const initialValues = untrack(() => chapterDialogValues(chapter));
	let chapterNumberValue = $state<number | string>(initialValues.chapterNumber);
	let chapterTitleValue = $state(initialValues.title);
	let parentChapterIdValue = $state(initialValues.parentChapterId);
	let partOrderValue = $state<number | string>(initialValues.partOrder);
	let durationValue = $state(initialValues.durationSeconds);
	let audioSizeBytesValue = $state<number | null>(initialValues.audioSizeBytes);
	let published = $state(initialValues.published);
	let audioUrlValue = $state(initialValues.audioUrl);

	const isEditing = $derived(Boolean(chapter));
	const parentOptions = $derived(buildParentChapterOptions(chapters, chapter?.id));

	const canonicalChapterUrl = $derived.by(() => {
		const origin = typeof window !== 'undefined' ? window.location.origin : '';
		return buildChapterCanonicalUrl(bookId, volumeId, chapter?.id ?? '', origin);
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

	const resetKey = $derived((chapter?.id ?? 'new') + ':' + (chapter?.audioUrl ?? ''));

	$effect(() => {
		const key = resetKey;
		if (key === loadedChapterKey) return;
		loadedChapterKey = key;
		const values = chapterDialogValues(chapter);
		chapterNumberValue = values.chapterNumber;
		chapterTitleValue = values.title;
		parentChapterIdValue = values.parentChapterId;
		partOrderValue = values.partOrder;
		durationValue = values.durationSeconds;
		audioSizeBytesValue = values.audioSizeBytes;
		published = values.published;
		audioUrlValue = values.audioUrl;
	});

	function notifyChapterForm() {
		notifyAutosave(chapterFormEl);
	}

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
			<Alert id="chapter-save-error" variant="error" class="rounded-lg p-3 text-destructive">
				{saveError}
			</Alert>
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

			<ChapterMainFields
				bind:chapterNumber={chapterNumberValue}
				bind:title={chapterTitleValue}
				telegramPostUrl={chapter?.telegramPostUrl ?? ''}
				{parentOptions}
				bind:parentChapterId={parentChapterIdValue}
				bind:partOrder={partOrderValue}
				bind:published
			/>

			<ChapterAudioPanel
				bind:audioUrl={audioUrlValue}
				bind:durationSeconds={durationValue}
				bind:audioSizeBytes={audioSizeBytesValue}
				invalid={Boolean(saveError) && !audioUrlValue}
				resetKey={loadedChapterKey}
				onnotify={notifyChapterForm}
			/>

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

		<ChapterTelegramAnnouncement
			generatedText={generatedTelegramPost}
			resetKey={loadedChapterKey}
			{onToast}
		/>

		{#if isEditing && chapter}
			<ChapterArchiveSection {chapter} {tracks} {audioVersions} {onToast} />
		{/if}
	</div>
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
