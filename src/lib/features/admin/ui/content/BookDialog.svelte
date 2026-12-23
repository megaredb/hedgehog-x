<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import HomeMediaPositionEditor from '$lib/features/admin/ui/content/HomeMediaPositionEditor.svelte';
	import VideoField from '$lib/features/admin/ui/content/VideoField.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { TriangleAlert } from '@lucide/svelte';
	import type { AdminBook } from '$lib/features/admin/ui/content/types';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';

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
					adminToast.success(adminStrings.bookSaved);
					return;
				}
				open = false;
				onSaved(data?.bookId ?? book?.id ?? '');
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				error = data?.error ?? adminStrings.bookSaveError;
				adminToast.error(error);
				await preserveScroll(() => update({ reset: false }));
			} else {
				error = adminStrings.serverRetryError;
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
	title={isEditing ? adminStrings.bookEditTitle : adminStrings.bookNewTitle}
	description={isEditing ? (book?.id ?? '') : adminStrings.bookNewDesc}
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
					<Label for="book-dialog-id" class="text-xs">{adminStrings.bookIdLabel}</Label>
					<Input
						id="book-dialog-id"
						name="id"
						placeholder={adminStrings.bookIdPlaceholder}
						class="font-mono text-xs"
					/>
				</div>
			{/if}

			<div class="space-y-1.5">
				<Label for="book-dialog-title" class="text-xs">{adminStrings.bookTitleLabel}</Label>
				<Input
					id="book-dialog-title"
					name="title"
					defaultValue={book?.title ?? ''}
					required
					maxlength={255}
					placeholder={adminStrings.bookTitlePlaceholder}
				/>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="book-dialog-status" class="text-xs">{adminStrings.contentStatusLabel}</Label>
					<select
						id="book-dialog-status"
						name="status"
						defaultValue={book?.status ?? 'ongoing'}
						class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
					>
						<option value="ongoing">{adminStrings.contentStatusOngoing}</option>
						<option value="completed">{adminStrings.contentStatusCompleted}</option>
						<option value="hiatus">{adminStrings.contentStatusHiatus}</option>
						<option value="dropped">{adminStrings.contentStatusDropped}</option>
					</select>
				</div>
				<div class="space-y-1.5">
					<Label for="book-dialog-color" class="text-xs">{adminStrings.bookThemeColorLabel}</Label>
					<Input
						id="book-dialog-color"
						name="themeColor"
						defaultValue={book?.themeColor ?? ''}
						placeholder={adminStrings.bookThemeColorPlaceholder}
						class="font-mono text-xs uppercase"
						maxlength={6}
					/>
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="book-dialog-description" class="text-xs">{adminStrings.bookDescLabel}</Label>
				<Textarea
					id="book-dialog-description"
					name="description"
					defaultValue={book?.description ?? ''}
					rows={3}
					placeholder={adminStrings.bookDescPlaceholder}
				/>
			</div>

			<ImageField
				urlField="coverUrl"
				value={book?.coverUrl ?? null}
				blurhash={book?.blurhash}
				label={adminStrings.bookCoverLabel}
				aspect="cover"
				hint={adminStrings.bookCoverHint}
				defaultFolder="books"
				bookId={book?.id ?? null}
			/>

			<div class="space-y-3 rounded-xl border border-border/50 bg-muted/20 p-3">
				<div>
					<p class="text-xs font-semibold">{adminStrings.bookHomeSectionTitle}</p>
					<p class="mt-0.5 text-[11px] text-muted-foreground">
						{adminStrings.bookHomeSectionDesc}
					</p>
				</div>
				<ImageField
					urlField="homeImageUrl"
					value={book?.homeImageUrl ?? null}
					label={adminStrings.bookHomeImageLabel}
					aspect="wide"
					hint={adminStrings.bookHomeImageHint}
					defaultFolder="home"
					bookId={book?.id ?? null}
				/>
				<VideoField
					urlField="homeVideoUrl"
					value={book?.homeVideoUrl ?? null}
					label={adminStrings.bookHomeVideoLabel}
					hint={adminStrings.bookHomeVideoHint}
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
						{pending ? adminStrings.bookCreating : adminStrings.bookCreateBtn}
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
