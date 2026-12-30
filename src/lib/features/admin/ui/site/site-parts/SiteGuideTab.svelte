<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { ChevronDown, ChevronUp, FolderOpen, GripVertical, Pencil, Trash2 } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { dirtyForm, notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll, resolveMediaUrl } from '$lib/shared/lib/utils';
	import { GUIDE_SETTINGS_VERSION } from '$lib/shared/types';
	import type { GuideSettings, GuideStepSettings, MediaLibraryFile } from '$lib/shared/types';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';

	let {
		settings,
		dirty = $bindable(false),
		pending = $bindable(false),
		saved = $bindable(false)
	}: {
		settings: GuideSettings;
		dirty?: boolean;
		pending?: boolean;
		saved?: boolean;
	} = $props();

	let steps = $state<GuideStepSettings[]>(structuredClone(untrack(() => settings.steps)));
	let baseline = JSON.stringify(untrack(() => settings.steps));
	let formEl = $state<HTMLFormElement | null>(null);
	let errorMessage = $state('');
	let savedTimer: ReturnType<typeof setTimeout> | null = null;

	let editOpen = $state(false);
	let editIndex = $state<number | null>(null);
	let draft = $state<GuideStepSettings | null>(null);
	let editError = $state('');
	let pickerOpen = $state(false);

	let dragIndex = $state<number | null>(null);
	let dragOverIndex = $state<number | null>(null);

	$effect(() => {
		return () => {
			if (savedTimer) clearTimeout(savedTimer);
		};
	});

	function touch() {
		saved = false;
		if (savedTimer) clearTimeout(savedTimer);
		savedTimer = null;
		errorMessage = '';
		notifyAutosave(formEl);
	}

	function flashSaved() {
		saved = true;
		if (savedTimer) clearTimeout(savedTimer);
		savedTimer = setTimeout(() => {
			saved = false;
			savedTimer = null;
		}, 2500);
	}

	function moveStep(index: number, direction: -1 | 1) {
		const next = index + direction;
		if (next < 0 || next >= steps.length) return;
		const reordered = [...steps];
		[reordered[index], reordered[next]] = [reordered[next], reordered[index]];
		steps = reordered;
		touch();
	}

	function startDrag(event: DragEvent, index: number) {
		if (pending) {
			event.preventDefault();
			return;
		}
		dragIndex = index;
		dragOverIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overCard(event: DragEvent, index: number) {
		if (dragIndex === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		dragOverIndex = index;
	}

	function endDrag() {
		dragIndex = null;
		dragOverIndex = null;
	}

	function dropCard(event: DragEvent, index: number) {
		event.preventDefault();
		const from = dragIndex;
		endDrag();
		if (from === null || from === index) return;
		const reordered = [...steps];
		const [moved] = reordered.splice(from, 1);
		if (!moved) return;
		reordered.splice(index, 0, moved);
		steps = reordered;
		touch();
	}

	function openEditor(index: number) {
		const source = steps[index];
		if (!source) return;
		draft = $state.snapshot(source) as GuideStepSettings;
		editIndex = index;
		editError = '';
		editOpen = true;
	}

	function closeEditor() {
		editIndex = null;
		draft = null;
		editError = '';
	}

	function applyDraft() {
		if (editIndex === null || !draft) return;
		const title = draft.title.trim();
		if (!title) {
			editError = adminStrings.siteGuideTitleRequired;
			return;
		}
		steps[editIndex] = {
			...draft,
			title,
			description: draft.description.trim(),
			audioUrl: draft.audioUrl.trim()
		};
		closeEditor();
		editOpen = false;
		touch();
	}

	function resetDraft() {
		steps = JSON.parse(baseline) as GuideStepSettings[];
		dirty = false;
		saved = false;
		errorMessage = '';
	}

	function handleAudioSelect(file: MediaLibraryFile) {
		if (draft) draft.audioUrl = file.url;
	}

	function clearAudio() {
		if (draft) draft.audioUrl = '';
	}
</script>

<div class="space-y-4">
	<div class="flex flex-wrap items-end justify-between gap-2">
		<div>
			<h2 class="text-lg font-semibold">{adminStrings.siteGuideTitle}</h2>
			<p class="mt-1 max-w-2xl text-sm text-muted-foreground">{adminStrings.siteGuideDesc}</p>
		</div>
		<span class="text-xs text-muted-foreground">{steps.length} шагов</span>
	</div>

	{#if errorMessage}
		<p role="alert" class="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
			{errorMessage}
		</p>
	{/if}

	<form
		bind:this={formEl}
		method="POST"
		action="?/saveGuideSettings"
		use:enhance={() => {
			pending = true;
			saved = false;
			errorMessage = '';
			return async ({ update, result }) => {
				await preserveScroll(() => update({ reset: false }));
				pending = false;
				if (result.type === 'success') {
					dirty = false;
					baseline = JSON.stringify(steps);
					flashSaved();
				} else if (result.type === 'failure') {
					const data = result.data as { error?: string } | undefined;
					errorMessage = data?.error ?? adminStrings.siteGuideError;
				} else {
					errorMessage = adminStrings.siteGuideError;
				}
			};
		}}
		use:dirtyForm={{
			onDirtyChange: (value) => {
				dirty = value;
				if (value) saved = false;
			}
		}}
		class="space-y-4"
	>
		<input type="hidden" name="guideVersion" value={GUIDE_SETTINGS_VERSION} />
		<input type="hidden" name="steps" value={JSON.stringify(steps)} />
		<ol class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="list" aria-label="Шаги гайда">
			{#each steps as step, index (step.id)}
				<li
					role="listitem"
					data-guide-admin-step={step.id}
					draggable="true"
					ondragstart={(event) => startDrag(event, index)}
					ondragend={endDrag}
					class="cursor-grab rounded-2xl border border-border/60 bg-card transition active:cursor-grabbing {dragIndex ===
					index
						? 'opacity-50'
						: ''} {dragOverIndex === index && dragIndex !== null
						? 'ring-2 ring-primary ring-offset-2'
						: ''}"
					ondragover={(event) => overCard(event, index)}
					ondrop={(event) => dropCard(event, index)}
				>
					<div class="flex h-full flex-col gap-3 p-4">
						<div class="flex items-start justify-between gap-2">
							<span
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary"
							>
								{index + 1}
							</span>
							<div class="flex items-center gap-0.5">
								<span
									class="rounded p-1 text-muted-foreground"
									title={adminStrings.siteGuideDragAria(step.title)}
									aria-hidden="true"
								>
									<GripVertical class="h-4 w-4" />
								</span>
								<Button
									type="button"
									variant="ghost"
									size="icon-xs"
									aria-label={adminStrings.siteGuideEditAria(step.title)}
									title={adminStrings.siteGuideEditTitle}
									onclick={() => openEditor(index)}
								>
									<Pencil class="size-4" aria-hidden="true" />
								</Button>
							</div>
						</div>

						<div class="min-w-0 flex-1">
							<h3 class="line-clamp-2 text-sm font-semibold">{step.title}</h3>
							<p class="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
								{step.description}
							</p>
						</div>

						<div class="mt-auto flex items-center justify-between gap-2">
							<span class="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
								{step.enabled ? adminStrings.siteGuideEnabled : 'Отключён'}
							</span>
							<span class="text-[11px] text-muted-foreground">
								{step.audioUrl ? adminStrings.siteGuideHasAudio : adminStrings.siteGuideNoAudio}
							</span>
						</div>
						<div class="flex items-center justify-end gap-0.5 border-t border-border/60 pt-2">
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								aria-label={`${adminStrings.siteGuideMoveUp}: ${step.title}`}
								disabled={index === 0}
								onclick={() => moveStep(index, -1)}
							>
								<ChevronUp class="size-4" aria-hidden="true" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								aria-label={`${adminStrings.siteGuideMoveDown}: ${step.title}`}
								disabled={index === steps.length - 1}
								onclick={() => moveStep(index, 1)}
							>
								<ChevronDown class="size-4" aria-hidden="true" />
							</Button>
						</div>
					</div>
				</li>
			{/each}
		</ol>

		<AdminFormSaveBar
			{dirty}
			{pending}
			justSaved={saved}
			saveLabel={adminStrings.siteGuideSave}
			onCancel={resetDraft}
			hideWhenClean={!saved}
			sticky
		/>
	</form>

	<BaseModal
		bind:open={editOpen}
		title={editIndex === null
			? adminStrings.siteGuideEditTitle
			: `${adminStrings.siteGuideEditTitle} ${editIndex + 1}`}
		description={adminStrings.siteGuideEditDesc}
		widthClass="sm:max-w-2xl"
		mobileDrawer
		onClose={closeEditor}
	>
		{#if draft}
			<div class="space-y-4">
				<div class="flex items-center gap-3">
					<Switch bind:checked={draft.enabled} aria-label={adminStrings.siteGuideEnabled} />
					<span class="text-sm">{adminStrings.siteGuideEnabled}</span>
				</div>

				<div class="space-y-1.5">
					<Label for="guide-edit-title">{adminStrings.siteGuideTitleField}</Label>
					<Input id="guide-edit-title" bind:value={draft.title} maxlength={200} />
				</div>

				<div class="space-y-1.5">
					<Label for="guide-edit-description">{adminStrings.siteGuideDescriptionField}</Label>
					<Textarea
						id="guide-edit-description"
						bind:value={draft.description}
						rows={4}
						maxlength={2000}
					/>
				</div>

				<div class="space-y-2 rounded-xl border border-border/60 p-3">
					<div class="text-sm font-medium">{adminStrings.siteGuideAudioField}</div>
					<div class="space-y-1.5">
						<Label for="guide-edit-audio">{adminStrings.siteGuideAudioUrl}</Label>
						<Input
							id="guide-edit-audio"
							bind:value={draft.audioUrl}
							placeholder="https://… или /api/media/…"
						/>
					</div>
					{#if draft.audioUrl}
						<audio
							controls
							preload="none"
							src={resolveMediaUrl(draft.audioUrl)}
							class="w-full"
							aria-label={`${adminStrings.siteGuideAudioField}: ${draft.title}`}
						></audio>
					{:else}
						<p class="text-xs text-muted-foreground">{adminStrings.siteGuideAudioEmpty}</p>
					{/if}
					<div class="flex flex-wrap items-center gap-2">
						<Button type="button" variant="outline" size="sm" onclick={() => (pickerOpen = true)}>
							<FolderOpen class="size-4" aria-hidden="true" />
							{draft.audioUrl
								? adminStrings.siteGuideAudioReplace
								: adminStrings.siteGuideAudioPick}
						</Button>
						{#if draft.audioUrl}
							<Button type="button" variant="ghost" size="sm" onclick={clearAudio}>
								<Trash2 class="size-4" aria-hidden="true" />
								{adminStrings.siteGuideAudioClear}
							</Button>
						{/if}
					</div>
				</div>

				{#if editError}
					<p role="alert" class="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
						{editError}
					</p>
				{/if}

				<div class="flex justify-end gap-2 border-t border-border/60 pt-3">
					<Button type="button" variant="ghost" onclick={() => (editOpen = false)}>
						{adminStrings.siteGuideEditCancel}
					</Button>
					<Button type="button" onclick={applyDraft}>{adminStrings.siteGuideEditApply}</Button>
				</div>
			</div>
		{/if}
	</BaseModal>

	<R2FilePicker
		bind:open={pickerOpen}
		type="audio"
		defaultFolder="audio"
		onSelect={handleAudioSelect}
	/>
</div>
