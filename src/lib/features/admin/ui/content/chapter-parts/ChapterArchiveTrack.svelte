<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Archive, ArrowUpToLine, Trash2 } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { adminStrings, strings } from '$lib/shared/constants';
	import {
		formatBytes,
		formatDuration,
		preserveScroll,
		resolveMediaUrl
	} from '$lib/shared/lib/utils';
	import type { AdminArchiveTrack } from '../types';
	import {
		chapterRangeLabel,
		formatChapterDate,
		isPromoteDisabled,
		promoteTrackTitle
	} from './chapter-dialog';

	interface Props {
		track: AdminArchiveTrack;
		currentAudioUrl: string;
		versionLabel: string;
		onToast: (kind: 'success' | 'error', text: string) => void;
		onError: (message: string) => void;
	}

	let { track, currentAudioUrl, versionLabel, onToast, onError }: Props = $props();

	let promoteConfirm = $state(false);
	let deleteConfirm = $state(false);
	let deleteConfirmChecked = $state(false);
	let archivePending = $state(false);

	const isCombined = $derived(track.chapterStart !== track.chapterEnd);
	const isSameFile = $derived(track.audioUrl === currentAudioUrl);
	const promoteDisabled = $derived(isPromoteDisabled(track, currentAudioUrl));
	const promoteTitle = $derived(promoteTrackTitle(track, currentAudioUrl));

	function resetConfirms() {
		promoteConfirm = false;
		deleteConfirm = false;
		deleteConfirmChecked = false;
	}

	function makeArchiveAction(successText: string): SubmitFunction {
		return () => {
			archivePending = true;
			onError('');
			return async ({ result, update }) => {
				archivePending = false;
				if (result.type === 'success') {
					resetConfirms();
					await preserveScroll(() => update({ reset: false }));
					onToast('success', successText);
				} else if (result.type === 'failure') {
					const data = result.data as { error?: string } | undefined;
					onError(data?.error ?? adminStrings.chapterArchiveUpdateError);
					await preserveScroll(() => update({ reset: false }));
				} else {
					onError(adminStrings.serverRetryError);
				}
			};
		};
	}

	const promoteEnhance = makeArchiveAction(adminStrings.chapterArchivePromoted);
	const deleteEnhance = makeArchiveAction(adminStrings.chapterArchiveDeleted);
	const updateTelegramEnhance = makeArchiveAction(adminStrings.chapterArchiveTelegramSaved);
</script>

<li class="rounded-lg border border-border/50 p-3">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div class="min-w-0">
			<div class="flex flex-wrap items-center gap-1.5">
				<Badge variant="secondary" class="gap-1">
					<Archive class="h-3 w-3" />
					{versionLabel}
				</Badge>
				<span class="font-mono text-[11px] text-muted-foreground">
					{chapterRangeLabel(track)}
				</span>
				{#if isCombined}
					<Badge variant="outline" class="text-[10px] text-warning-600 dark:text-warning-400">
						{adminStrings.chapterArchiveCombinedBadge}
					</Badge>
				{/if}
				{#if isSameFile}
					<Badge variant="outline" class="text-[10px]">
						{adminStrings.chapterArchiveSameFileBadge}
					</Badge>
				{/if}
			</div>
			<p class="mt-1 truncate text-sm font-medium">{track.title}</p>
			<p class="mt-0.5 text-[11px] text-muted-foreground">
				{formatDuration(track.durationSeconds)}
				{#if track.audioSizeBytes && track.audioSizeBytes > 0}
					· {formatBytes(track.audioSizeBytes)}
				{/if}
				{#if track.createdAt}
					{adminStrings.chapterArchiveAddedAtPrefix}{formatChapterDate(track.createdAt)}
				{/if}
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-1.5">
			{#if promoteConfirm}
				<form
					method="POST"
					action="?/audioPromote"
					use:enhance={promoteEnhance}
					class="flex items-center gap-1"
				>
					<input type="hidden" name="id" value={track.id} />
					<Button type="submit" size="xs" loading={archivePending} disabled={archivePending}>
						{adminStrings.chapterArchivePromoteConfirmYes}
					</Button>
					<Button type="button" size="xs" variant="ghost" onclick={() => (promoteConfirm = false)}>
						{adminStrings.chapterArchivePromoteConfirmNo}
					</Button>
				</form>
			{:else}
				<Button
					size="sm"
					variant="outline"
					class="gap-1.5"
					loading={archivePending}
					disabled={promoteDisabled || archivePending}
					title={promoteTitle}
					onclick={() => (promoteConfirm = true)}
				>
					<ArrowUpToLine class="h-3.5 w-3.5" />
					{adminStrings.chapterArchivePromoteBtn}
				</Button>
			{/if}

			{#if deleteConfirm}
				<form
					method="POST"
					action="?/audioDelete"
					use:enhance={deleteEnhance}
					class="flex flex-col items-end gap-1.5"
				>
					<input type="hidden" name="id" value={track.id} />
					<label class="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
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
							loading={archivePending}
							disabled={archivePending || !deleteConfirmChecked}
						>
							{strings.common.delete}
						</Button>
						<Button
							type="button"
							size="xs"
							variant="ghost"
							onclick={() => {
								deleteConfirm = false;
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
					loading={archivePending}
					disabled={archivePending}
					onclick={() => {
						deleteConfirm = true;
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
		<Button
			type="submit"
			size="xs"
			variant="outline"
			loading={archivePending}
			disabled={archivePending}
		>
			{strings.common.save}
		</Button>
	</form>
</li>
