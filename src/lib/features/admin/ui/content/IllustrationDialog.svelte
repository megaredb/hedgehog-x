<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import IllustrationTimingEditor from '$lib/features/admin/ui/content/IllustrationTimingEditor.svelte';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { TriangleAlert } from '@lucide/svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import type { AdminChapterOption, AdminIllustration } from '$lib/features/admin/ui/content/types';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		illustration?: AdminIllustration | null;
		volumeId: string;
		nextSortOrder: number;
		chapters?: AdminChapterOption[];
		timings?: Array<{ chapterId: string; showAtSeconds: number }>;
		onClose: () => void;
		onSaved: (illustrationId: string) => void;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let {
		illustration = null,
		volumeId,
		nextSortOrder,
		chapters = [],
		timings = [],
		onClose,
		onSaved,
		onToast
	}: Props = $props();

	let open = $state(true);
	let pending = $state(false);
	let dirty = $state(false);
	let justSaved = $state(false);
	let confirmDiscardOpen = $state(false);
	let timingsInput = $state<HTMLInputElement | null>(null);
	let error = $state('');
	const isEditing = $derived(Boolean(illustration));
	const chapterById = $derived(new SvelteMap(chapters.map((chapter) => [chapter.id, chapter])));
	interface TimingRow {
		chapterId: string;
		seconds: string;
	}
	let timingRows = $state<TimingRow[]>(
		untrack(() =>
			timings
				.filter((timing) => chapters.some((chapter) => chapter.id === timing.chapterId))
				.map((timing) => ({
					chapterId: timing.chapterId,
					seconds: String(timing.showAtSeconds)
				}))
		)
	);
	const timingJson = $derived(
		JSON.stringify(
			timingRows
				.filter((row) => row.chapterId && chapterById.has(row.chapterId))
				.map((row) => ({
					chapterId: row.chapterId,
					showAtSeconds: Math.max(0, Math.floor(Number(row.seconds) || 0))
				}))
		)
	);

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			if (result.type === 'success') {
				const data = result.data as { illustrationId?: string } | undefined;
				await preserveScroll(() => update({ reset: false, invalidateAll: !isEditing }));
				dirty = false;
				if (isEditing) {
					justSaved = true;
					onToast('success', adminStrings.illustrationSaved);
					return;
				}
				open = false;
				onToast('success', adminStrings.illustrationAdded);
				onSaved(data?.illustrationId ?? illustration?.id ?? '');
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				error = data?.error ?? adminStrings.illustrationSaveError;
				onToast('error', error);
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
	title={isEditing ? adminStrings.illustrationEditTitle : adminStrings.illustrationNewTitle}
	description={adminStrings.illustrationModalDesc}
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
			action="?/illustrationSave"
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
			<input type="hidden" name="volumeId" value={volumeId} />
			{#if isEditing}
				<input type="hidden" name="id" value={illustration?.id ?? ''} />
			{/if}

			<div class="grid gap-3 sm:grid-cols-3">
				<div class="space-y-1.5 sm:col-span-2">
					<Label for="illustration-caption" class="text-xs"
						>{adminStrings.illustrationCaptionLabel}</Label
					>
					<Input
						id="illustration-caption"
						name="caption"
						defaultValue={illustration?.caption ?? ''}
						maxlength={255}
						placeholder={adminStrings.illustrationCaptionPlaceholder}
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="illustration-sort" class="text-xs">{adminStrings.illustrationSortLabel}</Label
					>
					<Input
						id="illustration-sort"
						name="sortOrder"
						type="number"
						min="0"
						defaultValue={illustration?.sortOrder ?? nextSortOrder}
						class="font-mono text-xs"
					/>
					<p class="text-[11px] text-muted-foreground">
						{adminStrings.illustrationSortHint}
					</p>
				</div>
			</div>

			<ImageField
				urlField="imageUrl"
				value={illustration?.imageUrl ?? null}
				blurhash={illustration?.blurhash}
				label={adminStrings.illustrationImageLabel}
				aspect="wide"
				hint={adminStrings.r2ImageHint}
				defaultFolder="illustrations"
				{volumeId}
			/>

			<IllustrationTimingEditor
				{chapters}
				bind:timings={timingRows}
				onchange={() =>
					setTimeout(() => {
						timingsInput?.dispatchEvent(new Event('input', { bubbles: true }));
						timingsInput?.dispatchEvent(new Event('change', { bubbles: true }));
					}, 0)}
			/>
			<input bind:this={timingsInput} type="hidden" name="timings" value={timingJson} />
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
						{pending ? adminStrings.illustrationAdding : adminStrings.illustrationAddBtn}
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
