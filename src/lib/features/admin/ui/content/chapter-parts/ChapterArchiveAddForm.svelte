<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { Upload } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import R2FilePicker from '../R2FilePicker.svelte';
	import type { AdminAudioVersion, AdminChapter } from '../types';
	import { archiveAudioHint, buildVersionOptions } from './chapter-dialog';
	import { probeAudioDuration } from './chapter-audio';
	import ChapterAudioPickButton from './ChapterAudioPickButton.svelte';

	interface Props {
		open: boolean;
		chapter: AdminChapter;
		audioVersions: AdminAudioVersion[];
		onToast: (kind: 'success' | 'error', text: string) => void;
		onError: (message: string) => void;
		onClose: () => void;
	}

	let { open, chapter, audioVersions, onToast, onError, onClose }: Props = $props();

	let archiveTitle = $state(untrack(() => chapter.title));
	let archiveVersionId = $state('old');
	let archiveAudioUrl = $state('');
	let archiveTelegramPostUrl = $state('');
	let archiveDurationValue = $state(untrack(() => chapter.durationSeconds));
	let archiveAudioSizeBytes = $state<number | null>(untrack(() => chapter.audioSizeBytes));
	let archiveAudioPickerOpen = $state(false);
	let archivePending = $state(false);
	let loadedKey = $state('');

	const versionOptions = $derived(buildVersionOptions(audioVersions));
	const versionSelectOptions = $derived(
		versionOptions.map((option) => ({ value: option.id, label: option.label }))
	);
	const audioHint = $derived(
		archiveAudioHint(
			archiveAudioUrl,
			archiveDurationValue,
			archiveAudioSizeBytes,
			chapter.durationSeconds
		)
	);

	$effect(() => {
		const key = chapter.id + ':' + chapter.audioUrl;
		if (key === loadedKey) return;
		loadedKey = key;
		archiveTitle = chapter.title;
		archiveDurationValue = chapter.durationSeconds;
		archiveAudioSizeBytes = chapter.audioSizeBytes;
		archiveAudioUrl = '';
		archiveTelegramPostUrl = '';
		archiveAudioPickerOpen = false;
	});

	function selectArchiveAudio(file: MediaLibraryFile) {
		archiveAudioUrl = file.url;
		archiveAudioSizeBytes = file.size > 0 ? file.size : null;
		probeAudioDuration(file.url, (seconds) => {
			archiveDurationValue = seconds;
		});
	}

	function removeArchiveAudio() {
		archiveAudioUrl = '';
		archiveAudioSizeBytes = chapter.audioSizeBytes ?? null;
		archiveDurationValue = chapter.durationSeconds;
	}

	const submitArchiveAdd: SubmitFunction = () => {
		archivePending = true;
		onError('');
		return async ({ result, update }) => {
			archivePending = false;
			if (result.type === 'success') {
				archiveAudioUrl = '';
				archiveTelegramPostUrl = '';
				archiveAudioSizeBytes = null;
				await preserveScroll(() => update({ reset: false }));
				onClose();
				onToast('success', adminStrings.chapterArchiveAdded);
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				onError(data?.error ?? adminStrings.chapterArchiveAddError);
				await preserveScroll(() => update({ reset: false }));
			} else {
				onError(adminStrings.serverRetryError);
			}
		};
	};
</script>

{#if open}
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
					<Label for="archive-title" class="text-xs">
						{adminStrings.chapterArchiveTitleLabel}
					</Label>
					<Input
						id="archive-title"
						name="title"
						required
						bind:value={archiveTitle}
						class="text-sm"
					/>
				</div>
				<div class="space-y-1.5 sm:col-span-2">
					<Label for="archive-version" class="text-xs">
						{adminStrings.chapterArchiveKindLabel}
					</Label>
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
						<EntitySelect
							width="full"
							id="archive-version"
							name="versionId"
							value={archiveVersionId}
							onValueChange={(value) => (archiveVersionId = value)}
							options={versionSelectOptions}
							ariaLabel={adminStrings.chapterArchiveKindLabel}
						/>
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
					<Label for="archive-start" class="text-xs">
						{adminStrings.chapterArchiveStartLabel}
					</Label>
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
					<Label for="archive-end" class="text-xs">
						{adminStrings.chapterArchiveEndLabel}
					</Label>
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
						<ChapterAudioPickButton
							hasAudio={Boolean(archiveAudioUrl)}
							onclick={() => (archiveAudioPickerOpen = true)}
						/>
						{#if archiveAudioUrl}
							<Button type="button" size="sm" variant="ghost" onclick={removeArchiveAudio}>
								{adminStrings.chapterRemoveAudioBtn}
							</Button>
						{/if}
					</div>
					<p class="text-[11px] text-muted-foreground">{audioHint}</p>
				</div>
			</div>
			<div class="flex items-center gap-2">
				<Button
					type="submit"
					size="sm"
					class="gap-1.5"
					loading={archivePending}
					disabled={archivePending}
				>
					<Upload class="h-3.5 w-3.5" />
					{archivePending ? strings.common.saving : adminStrings.chapterArchiveSaveBtn}
				</Button>
				<Button type="button" size="sm" variant="ghost" onclick={onClose}>
					{strings.common.cancel}
				</Button>
			</div>
		</form>
	</div>
{/if}

<R2FilePicker bind:open={archiveAudioPickerOpen} type="audio" onSelect={selectArchiveAudio} />
