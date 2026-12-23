<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate, goto } from '$app/navigation';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import ConfirmDeleteForm from '$lib/features/admin/ui/ConfirmDeleteForm.svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { Switch } from '$lib/shared/ui/switch';
	import { TriangleAlert } from '@lucide/svelte';
	import type { AdminVolume } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		bookId: string;
		volume?: AdminVolume | null;
		onSaved?: (volumeId: string) => void;
		onDeleted?: () => void;
	}

	let { bookId, volume = null, onSaved, onDeleted }: Props = $props();

	let pending = $state(false);
	let dirty = $state(false);
	let justSaved = $state(false);
	let published = $state(untrack(() => volume?.published ?? false));
	let error = $state('');
	let confirmLeaveOpen = $state(false);
	let pendingNavUrl = $state<string | null>(null);
	let bypassLeaveGuard = false;
	const isEditing = $derived(Boolean(volume));

	beforeNavigate((navigation) => {
		if (bypassLeaveGuard) {
			bypassLeaveGuard = false;
			return;
		}
		if (isEditing && dirty && !pending) {
			navigation.cancel();
			pendingNavUrl = navigation.to?.url.href ?? null;
			confirmLeaveOpen = true;
		}
	});

	async function confirmLeave() {
		confirmLeaveOpen = false;
		dirty = false;
		const target = pendingNavUrl;
		pendingNavUrl = null;
		if (target) {
			bypassLeaveGuard = true;
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(target);
		}
	}

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			if (result.type === 'success') {
				const data = result.data as { volumeId?: string } | undefined;
				await preserveScroll(() => update({ reset: false }));
				dirty = false;
				if (isEditing) {
					justSaved = true;
					adminToast.success(adminStrings.volumeSaved);
					return;
				}
				onSaved?.(data?.volumeId ?? volume?.id ?? '');
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				error = data?.error ?? adminStrings.volumeSaveError;
				adminToast.error(error);
				await preserveScroll(() => update({ reset: false }));
			} else {
				error = adminStrings.serverRetryError;
			}
		};
	};

	function handleDeleted() {
		dirty = false;
		onDeleted?.();
	}

	function handleDeleteError(message: string) {
		error = message;
	}
</script>

<div class="space-y-4">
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
		action="?/volumeSave"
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
		<input type="hidden" name="bookId" value={bookId} />
		<input type="hidden" name="published" value={String(published)} />
		{#if isEditing}
			<input type="hidden" name="id" value={volume?.id ?? ''} />
		{/if}

		<div class="grid gap-3 sm:grid-cols-3">
			<div class="space-y-1.5">
				<Label for="volume-form-number" class="text-xs">{adminStrings.volumeNumberLabel}</Label>
				<Input
					id="volume-form-number"
					name="volumeNumber"
					type="number"
					min="1"
					defaultValue={volume?.volumeNumber ?? ''}
					placeholder={adminStrings.volumeNumberPlaceholder}
					class="font-mono text-xs"
				/>
				<p class="text-[11px] text-muted-foreground">{adminStrings.volumeNumberHint}</p>
			</div>
			<div class="space-y-1.5">
				<Label for="volume-form-sort-order" class="text-xs"
					>{adminStrings.volumeSortOrderLabel}</Label
				>
				<Input
					id="volume-form-sort-order"
					name="sortOrder"
					type="number"
					min="0"
					defaultValue={volume?.sortOrder ?? ''}
					placeholder={adminStrings.volumeSortOrderPlaceholder}
					class="font-mono text-xs"
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="volume-form-status" class="text-xs">{adminStrings.contentStatusLabel}</Label>
				<select
					id="volume-form-status"
					name="status"
					defaultValue={volume?.status ?? 'ongoing'}
					class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
				>
					<option value="ongoing">{adminStrings.contentStatusOngoing}</option>
					<option value="completed">{adminStrings.contentStatusCompleted}</option>
					<option value="hiatus">{adminStrings.contentStatusHiatus}</option>
					<option value="dropped">{adminStrings.contentStatusDropped}</option>
				</select>
			</div>
		</div>

		<div class="space-y-1.5">
			<Label for="volume-form-title" class="text-xs">{adminStrings.volumeTitleLabel}</Label>
			<Input
				id="volume-form-title"
				name="title"
				required
				maxlength={255}
				defaultValue={volume?.title ?? ''}
				placeholder={adminStrings.volumeTitlePlaceholder}
			/>
		</div>

		<label
			class="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 p-3 text-xs"
		>
			<span>
				<span class="block font-medium">{adminStrings.volumePublishedLabel}</span>
				<span class="mt-0.5 block text-[11px] text-muted-foreground">
					{adminStrings.volumePublishedHint}
				</span>
			</span>
			<Switch bind:checked={published} aria-label={adminStrings.volumePublishedAria} />
		</label>

		<div class="space-y-1.5">
			<Label for="volume-form-display-label" class="text-xs">
				{adminStrings.volumeDisplayLabel}
			</Label>
			<Input
				id="volume-form-display-label"
				name="displayLabel"
				maxlength={120}
				defaultValue={volume?.displayLabel ?? ''}
				placeholder={adminStrings.volumeDisplayLabelPlaceholder}
			/>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.volumeDisplayLabelHint}
			</p>
		</div>

		<div class="space-y-1.5">
			<Label for="volume-form-badge-label" class="text-xs">
				{adminStrings.volumeBadgeLabel}
			</Label>
			<Input
				id="volume-form-badge-label"
				name="badgeLabel"
				maxlength={80}
				defaultValue={volume?.badgeLabel ?? ''}
				placeholder={adminStrings.volumeBadgeLabelPlaceholder}
			/>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.volumeBadgeLabelHint}
			</p>
		</div>

		<div class="space-y-1.5">
			<Label for="volume-form-description" class="text-xs">{adminStrings.bookDescLabel}</Label>
			<Textarea
				id="volume-form-description"
				name="description"
				rows={3}
				defaultValue={volume?.description ?? ''}
				placeholder={adminStrings.volumeDescPlaceholder}
			/>
		</div>

		<ImageField
			urlField="coverUrl"
			value={volume?.coverUrl ?? null}
			blurhash={volume?.blurhash}
			label={adminStrings.volumeCoverLabel}
			aspect="cover"
			hint={adminStrings.r2ImageHint}
			defaultFolder="volumes"
			{bookId}
			volumeId={volume?.id ?? null}
		/>

		{#if isEditing}
			<AdminFormSaveBar {dirty} {pending} {justSaved} />
		{:else}
			<div class="flex flex-wrap items-center gap-2 pt-1">
				<Button type="submit" disabled={pending}>
					{pending ? adminStrings.bookCreating : adminStrings.volumeCreateBtn}
				</Button>
			</div>
		{/if}
	</form>

	{#if isEditing}
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3"
		>
			<div>
				<p class="text-sm font-medium">{adminStrings.volumeDeleteTitle}</p>
				<p class="mt-0.5 text-xs text-muted-foreground">
					{adminStrings.volumeDeleteHint}
				</p>
			</div>
			<ConfirmDeleteForm
				id={volume?.id ?? ''}
				action="?/volumeDelete"
				title={adminStrings.volumeDeleteConfirmTitlePrefix +
					(volume?.title ?? '') +
					adminStrings.volumeDeleteConfirmTitleSuffix}
				description={adminStrings.volumeDeleteConfirmDesc}
				text={adminStrings.volumeDeleteBtn}
				requireConfirmation
				confirmationDescription={adminStrings.volumeDeleteModalDesc}
				checkboxName="deleteFiles"
				checkboxLabel={adminStrings.volumeDeleteFilesLabel}
				checkboxDescription={adminStrings.volumeDeleteFilesDesc}
				onDeleted={handleDeleted}
				onError={handleDeleteError}
			/>
		</div>
	{/if}
</div>

<ConfirmModal
	bind:open={confirmLeaveOpen}
	title="Есть несохранённые изменения"
	description="Есть несохранённые изменения тома. Покинуть страницу без сохранения?"
	confirmLabel="Покинуть страницу"
	cancelLabel="Продолжить редактирование"
	destructive={true}
	onConfirm={confirmLeave}
	onCancel={() => {
		confirmLeaveOpen = false;
		pendingNavUrl = null;
	}}
/>
