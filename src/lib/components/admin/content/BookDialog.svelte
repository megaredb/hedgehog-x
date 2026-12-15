<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import AdminFormSaveBar from '$lib/components/admin/AdminFormSaveBar.svelte';
	import ImageField from './ImageField.svelte';
	import { dirtyForm } from '$lib/actions/autosave';
	import { preserveScroll } from '$lib/utils/preserve-scroll';
	import { adminToast } from '$lib/components/admin/toast.svelte';
	import HomeMediaPositionEditor from './HomeMediaPositionEditor.svelte';
	import VideoField from './VideoField.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { TriangleAlert } from '@lucide/svelte';
	import type { AdminBook } from './types';
	import strings from '$lib/constants/strings';

	interface Props {
		book?: AdminBook | null;
		onClose: () => void;
		onSaved: (bookId: string) => void;
	}

	let { book = null, onClose, onSaved }: Props = $props();

	let open = $state(true);
	let pending = $state(false);
	let dirty = $state(false);
	let justSaved = $state(false);
	let confirmDiscardOpen = $state(false);
	let error = $state('');
	const isEditing = $derived(Boolean(book));

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			if (result.type === 'success') {
				const data = result.data as { bookId?: string } | undefined;
				await preserveScroll(() => update({ reset: false }));
				dirty = false;
				if (isEditing) {
					justSaved = true;
					adminToast.success(strings.admin.bookSaved);
					return;
				}
				open = false;
				onSaved(data?.bookId ?? book?.id ?? '');
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				error = data?.error ?? strings.admin.bookSaveError;
				adminToast.error(error);
				await preserveScroll(() => update({ reset: false }));
			} else {
				error = strings.admin.serverRetryError;
			}
		};
	};

	function forceClose() {
		dirty = false;
		confirmDiscardOpen = false;
		open = false;
		onClose();
	}

	function close() {
		if (isEditing && dirty && !pending) {
			confirmDiscardOpen = true;
			return;
		}
		forceClose();
	}
</script>

<BaseModal
	bind:open
	title={isEditing ? strings.admin.bookEditTitle : strings.admin.bookNewTitle}
	description={isEditing ? (book?.id ?? '') : strings.admin.bookNewDesc}
	widthClass="sm:max-w-xl"
	onClose={close}
>
	<div class="min-h-0 space-y-4 pr-1">
		{#if error}
			<div
				class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{error}</span>
			</div>
		{/if}

		<form
			method="POST"
			action="?/bookSave"
			enctype="multipart/form-data"
			use:enhance={submit}
			use:dirtyForm={{
				enabled: isEditing,
				onDirtyChange: (v) => {
					dirty = v;
					if (v) justSaved = false;
				}
			}}
			class="space-y-4"
		>
			<input type="hidden" name="mode" value={isEditing ? 'update' : 'create'} />
			{#if isEditing}
				<input type="hidden" name="id" value={book?.id ?? ''} />
			{:else}
				<div class="space-y-1.5">
					<Label for="book-dialog-id" class="text-xs">{strings.admin.bookIdLabel}</Label>
					<Input
						id="book-dialog-id"
						name="id"
						placeholder={strings.admin.bookIdPlaceholder}
						class="font-mono text-xs"
					/>
				</div>
			{/if}

			<div class="space-y-1.5">
				<Label for="book-dialog-title" class="text-xs">{strings.admin.bookTitleLabel}</Label>
				<Input
					id="book-dialog-title"
					name="title"
					defaultValue={book?.title ?? ''}
					required
					maxlength={255}
					placeholder={strings.admin.bookTitlePlaceholder}
				/>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="book-dialog-status" class="text-xs">{strings.admin.contentStatusLabel}</Label>
					<select
						id="book-dialog-status"
						name="status"
						defaultValue={book?.status ?? 'ongoing'}
						class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
					>
						<option value="ongoing">{strings.admin.contentStatusOngoing}</option>
						<option value="completed">{strings.admin.contentStatusCompleted}</option>
						<option value="hiatus">{strings.admin.contentStatusHiatus}</option>
						<option value="dropped">{strings.admin.contentStatusDropped}</option>
					</select>
				</div>
				<div class="space-y-1.5">
					<Label for="book-dialog-color" class="text-xs">{strings.admin.bookThemeColorLabel}</Label>
					<Input
						id="book-dialog-color"
						name="themeColor"
						defaultValue={book?.themeColor ?? ''}
						placeholder={strings.admin.bookThemeColorPlaceholder}
						class="font-mono text-xs uppercase"
						maxlength={6}
					/>
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="book-dialog-description" class="text-xs">{strings.admin.bookDescLabel}</Label>
				<Textarea
					id="book-dialog-description"
					name="description"
					defaultValue={book?.description ?? ''}
					rows={3}
					placeholder={strings.admin.bookDescPlaceholder}
				/>
			</div>

			<ImageField
				urlField="coverUrl"
				value={book?.coverUrl ?? null}
				blurhash={book?.blurhash}
				label={strings.admin.bookCoverLabel}
				aspect="cover"
				hint={strings.admin.bookCoverHint}
				defaultFolder="books"
				bookId={book?.id ?? null}
			/>

			<div class="space-y-3 rounded-xl border border-border/50 bg-muted/20 p-3">
				<div>
					<p class="text-xs font-semibold">{strings.admin.bookHomeSectionTitle}</p>
					<p class="mt-0.5 text-[11px] text-muted-foreground">
						{strings.admin.bookHomeSectionDesc}
					</p>
				</div>
				<ImageField
					urlField="homeImageUrl"
					value={book?.homeImageUrl ?? null}
					label={strings.admin.bookHomeImageLabel}
					aspect="wide"
					hint={strings.admin.bookHomeImageHint}
					defaultFolder="home"
					bookId={book?.id ?? null}
				/>
				<VideoField
					urlField="homeVideoUrl"
					value={book?.homeVideoUrl ?? null}
					label={strings.admin.bookHomeVideoLabel}
					hint={strings.admin.bookHomeVideoHint}
					defaultFolder="home"
					bookId={book?.id ?? null}
				/>

				<HomeMediaPositionEditor
					imageUrl={book?.homeImageUrl ?? null}
					videoUrl={book?.homeVideoUrl ?? null}
					imagePortraitX={book?.homeImagePortraitX ?? 50}
					imagePortraitY={book?.homeImagePortraitY ?? 50}
					imageLandscapeX={book?.homeImageLandscapeX ?? 50}
					imageLandscapeY={book?.homeImageLandscapeY ?? 50}
					videoPortraitX={book?.homeVideoPortraitX ?? 50}
					videoPortraitY={book?.homeVideoPortraitY ?? 50}
					videoLandscapeX={book?.homeVideoLandscapeX ?? 50}
					videoLandscapeY={book?.homeVideoLandscapeY ?? 50}
				/>
			</div>

			{#if isEditing}
				<AdminFormSaveBar {dirty} {pending} {justSaved}>
					{#snippet extraActions()}
						<Button type="button" variant="outline" size="sm" onclick={close}>
							{strings.common.close}
						</Button>
					{/snippet}
				</AdminFormSaveBar>
			{:else}
				<div class="flex items-center gap-2 pt-1">
					<Button type="submit" class="flex-1" disabled={pending}>
						{pending ? strings.admin.bookCreating : strings.admin.bookCreateBtn}
					</Button>
					<Button type="button" variant="outline" onclick={close}>
						{strings.common.cancel}
					</Button>
				</div>
			{/if}
		</form>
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
