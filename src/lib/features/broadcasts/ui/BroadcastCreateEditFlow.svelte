<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { tick } from 'svelte';
	import { ArrowRight, ChevronRight, CircleHelp, ImageOff } from '@lucide/svelte';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import { Card } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { DateTimePickerField } from '$lib/shared/ui/date-time-picker-parts';
	import { Switch } from '$lib/shared/ui/switch';
	import * as Tooltip from '$lib/shared/ui/tooltip';
	import {
		formatPickerDateDisplay,
		formatPickerDateValue,
		parsePickerDateString
	} from '$lib/shared/ui/date-time-picker-utils';
	import { BroadcastPlaylistEditor } from '$lib/widgets/broadcast-playlist-editor';
	import { AdaptiveNavigator, type NavApi, type NavItem } from '$lib/shared/ui/adaptive-navigation';
	import { adminStrings, strings } from '$lib/shared/constants';
	import {
		buildInitialBroadcastPlaylist,
		resolveBroadcastPlaylist,
		serializeBroadcastPlaylist,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import {
		formatBroadcastDuration,
		formatLocalDateTimeInput,
		localDateTimeInputToIso,
		pluralRu
	} from '$lib/shared/lib/utils';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';
	import BroadcastCoverField from './list-parts/BroadcastCoverField.svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import BroadcastChapterPickerContent from './BroadcastChapterPickerContent.svelte';
	import { buildVolumeInfoIndex } from './list-parts/picker-library';
	import { mergePlaylistSelection } from './list-parts/playlist-editing';
	import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
	import BroadcastFormChecks from './list-parts/BroadcastFormChecks.svelte';
	import BroadcastScheduleLevel from './BroadcastScheduleLevel.svelte';
	import BroadcastFormSkeleton from './list-parts/BroadcastFormSkeleton.svelte';
	import { validateBroadcastForm, validateBroadcastSchedule } from './list-parts/broadcast-form';

	interface Props {
		data: BroadcastsNewPageData | null;
		loading?: boolean;
		error?: string;
		onRetry?: () => void;
		open?: boolean;
		onClose?: () => void;
		mode?: 'community' | 'admin';
		initialStep?: 'details' | 'program' | 'review' | 'chapters';
	}

	let {
		data,
		loading = false,
		error = '',
		onRetry,
		open = $bindable(false),
		onClose,
		mode = 'community',
		initialStep = undefined
	}: Props = $props();

	let library = $state<BroadcastsNewPageData['library']>([]);
	let editing = $state<BroadcastsNewPageData['editing']>(null);
	let coverOptions = $state<BroadcastsNewPageData['coverOptions']>([]);
	let coverUploadsEnabled = $state(true);
	let coverMaxBytes = $state(15 * 1024 * 1024);
	let editingCoverUrl = $state('');
	let coverR2PickerOpen = $state(false);
	let dataInitializedFor: BroadcastsNewPageData | null = null;

	function localInput(value: Date | string): string {
		return formatLocalDateTimeInput(value, browser ? undefined : 'Europe/Moscow');
	}

	const defaultStart = localInput(new Date(Date.now() + 15 * 60 * 1000));
	let scheduledStartAt = $state(defaultStart);
	let title = $state('');
	let description = $state('');
	let playlist = $state<BroadcastPlaylistRow[]>([]);
	let chatEnabled = $state(true);
	let saveRecording = $state(true);
	let publishAfterEnd = $state(true);
	let coverUrl = $state('');
	let customCoverFile = $state<File | null>(null);
	let customCoverPreviewUrl = $state<string | null>(null);
	let reviewCoverInput = $state<HTMLInputElement | null>(null);
	let titleInput = $state<HTMLInputElement | null>(null);
	let reviewFormEl = $state<HTMLFormElement | null>(null);
	let clientError = $state('');
	let chapterPickerRef = $state<{ confirm: () => void } | null>(null);
	let chapterPickerCount = $state(0);
	let schedulePickerRef = $state<{ confirm: () => void } | null>(null);
	let scheduleFieldEl = $state<HTMLDivElement | null>(null);
	let draftRestored = false;
	let restoredDraftDirty = $state(false);

	function draftKey(editId: string | null | undefined) {
		if (mode === 'admin') return 'admin-broadcast-create-draft-v1';
		return 'broadcast-create-draft-v1:' + (editId ?? 'new');
	}

	function resetDraft() {
		try {
			sessionStorage.removeItem(draftKey(editing?.id));
		} catch {
			// ignore unavailable storage
		}
		title = '';
		description = '';
		scheduledStartAt = defaultStart;
		playlist = [];
		chatEnabled = true;
		saveRecording = true;
		publishAfterEnd = true;
		coverUrl = '';
		customCoverFile = null;
		clientError = '';
	}

	$effect(() => {
		const next = data;
		if (!next || next === dataInitializedFor) return;
		dataInitializedFor = next;
		library = next.library;
		editing = next.editing;
		coverOptions = next.coverOptions ?? [];
		coverUploadsEnabled = next.coverUploadsEnabled ?? true;
		coverMaxBytes = next.coverMaxBytes ?? 15 * 1024 * 1024;
		editingCoverUrl = next.editing?.coverUrl ?? '';
		scheduledStartAt = next.editing ? localInput(next.editing.scheduledStartAt) : defaultStart;
		title = next.editing?.title ?? '';
		description = next.editing?.description ?? '';
		playlist = buildInitialBroadcastPlaylist(next.editing);
		chatEnabled = next.editing ? next.editing.chatEnabled : true;
		saveRecording = next.editing ? next.editing.saveRecording : true;
		publishAfterEnd = next.editing
			? next.editing.endedAt
				? Boolean(next.editing.publishedAt)
				: next.editing.publishAfterEnd
			: true;
		coverUrl = next.editing?.coverUrl ?? '';
		clientError = '';

		if (browser && !draftRestored) {
			draftRestored = true;
			try {
				const raw = sessionStorage.getItem(draftKey(next.editing?.id));
				const draft = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
				if (draft) {
					const draftTitle = typeof draft.title === 'string' ? draft.title.slice(0, 255) : title;
					const draftDescription =
						typeof draft.description === 'string' ? draft.description.slice(0, 4000) : description;
					const draftStart =
						typeof draft.scheduledStartAt === 'string' ? draft.scheduledStartAt : scheduledStartAt;
					const draftPlaylist = Array.isArray(draft.playlist)
						? (draft.playlist as BroadcastPlaylistRow[])
						: playlist;
					const draftChatEnabled =
						typeof draft.chatEnabled === 'boolean' ? draft.chatEnabled : chatEnabled;
					const draftSaveRecording =
						typeof draft.saveRecording === 'boolean' ? draft.saveRecording : saveRecording;
					const draftPublishAfterEnd =
						typeof draft.publishAfterEnd === 'boolean' && !next.editing?.endedAt
							? draft.publishAfterEnd
							: publishAfterEnd;
					const draftCoverUrl = typeof draft.coverUrl === 'string' ? draft.coverUrl : coverUrl;
					// A saved draft is only "dirty" when it actually differs from the
					// current server state. Otherwise visiting the edit flow and leaving
					// immediately would wrongly ask «Закрыть без сохранения?».
					restoredDraftDirty =
						draftTitle !== title ||
						draftDescription !== description ||
						draftStart !== scheduledStartAt ||
						JSON.stringify(draftPlaylist) !== JSON.stringify(playlist) ||
						draftChatEnabled !== chatEnabled ||
						draftSaveRecording !== saveRecording ||
						draftPublishAfterEnd !== publishAfterEnd ||
						draftCoverUrl !== coverUrl;
					title = draftTitle;
					description = draftDescription;
					scheduledStartAt = draftStart;
					playlist = draftPlaylist;
					chatEnabled = draftChatEnabled;
					saveRecording = draftSaveRecording;
					publishAfterEnd = draftPublishAfterEnd;
					coverUrl = draftCoverUrl;
				}
			} catch {
				// A corrupt draft must never block the creation form.
			}
		}
	});
	const scheduledStartAtIso = $derived(browser ? localDateTimeInputToIso(scheduledStartAt) : '');
	const scheduleDate = $derived(parsePickerDateString(scheduledStartAt) ?? new Date());
	const scheduleDisplay = $derived(formatPickerDateDisplay(scheduleDate, 'datetime'));
	const scheduleInputValue = $derived(formatPickerDateValue(scheduleDate, 'datetime'));
	const serializedPlaylist = $derived(serializeBroadcastPlaylist(playlist));
	const resolvedPlaylist = $derived(resolveBroadcastPlaylist(library, playlist));
	const totalDuration = $derived(
		resolvedPlaylist.reduce((sum, row) => sum + row.durationSeconds, 0)
	);
	const coverTriggerLabel = $derived(
		customCoverFile
			? customCoverFile.name
			: coverUrl
				? (coverOptions.find((option) => option.url === coverUrl)?.label ??
					strings.broadcasts.formCurrentCoverOption)
				: strings.broadcasts.formNoCoverOption
	);
	const formAction = $derived(
		mode === 'admin'
			? editing
				? resolve('/admin/broadcasts') +
					'?edit=' +
					encodeURIComponent(editing.id) +
					'&step=review&/updateBroadcast'
				: resolve('/admin/broadcasts') + '?create=1&step=review&/createBroadcast'
			: resolve('/broadcasts') +
					'?create=1' +
					(editing ? `&edit=${encodeURIComponent(editing.id)}` : '') +
					'&step=review&/' +
					(editing ? 'updateBroadcast' : 'createBroadcast')
	);
	const flowError = $derived(clientError || page.form?.error?.trim() || '');
	const summaryStartDisplay = $derived.by(() => {
		if (!browser) return scheduleDisplay;
		const day = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(
			scheduleDate
		);
		const time = scheduledStartAt.split('T')[1]?.slice(0, 5) ?? '';
		return `${day}, ${time}`;
	});
	const wizardSteps = [
		{ id: 'details', label: strings.broadcasts.formStepDetails },
		{ id: 'program', label: strings.broadcasts.formStepProgram },
		{ id: 'review', label: strings.broadcasts.formStepReview }
	] as const;
	const initialStepId = $derived.by(() => {
		if (initialStep) return initialStep;
		const step = page.url.searchParams.get('step');
		return step === 'program' || step === 'review' ? step : 'details';
	});
	const editEnded = $derived(Boolean(editing?.endedAt));
	const lockSchedule = $derived(Boolean(editing?.startedAt));
	const lockProgram = $derived(editEnded);
	const lockSettings = $derived(editEnded);
	const lockedChapterIds = $derived(editing?.lockedChapterIds ?? []);
	const reviewGate = $derived.by(() => {
		if (!title.trim()) return strings.broadcasts.formTitleRequired;
		if (lockSchedule) {
			if (resolvedPlaylist.length === 0) return strings.broadcasts.programEmptyError;
			if (resolvedPlaylist.some((row) => !row.available)) {
				return strings.broadcasts.programUnavailableError;
			}
			return '';
		}
		return validateBroadcastForm({ scheduledStartAt, scheduledStartAtIso }, resolvedPlaylist) ?? '';
	});
	const volumeInfoByChapterId = $derived(buildVolumeInfoIndex(library));
	const reviewProgramGroups = $derived.by(() => {
		const groups: Array<{
			key: string;
			bookTitle: string;
			volumeTitle: string;
			coverUrl: string | null;
			durationSeconds: number;
			rows: typeof resolvedPlaylist;
		}> = [];
		for (const row of resolvedPlaylist) {
			const key = row.bookTitle + '\u0000' + row.volumeTitle;
			let group = groups.find((candidate) => candidate.key === key);
			if (!group) {
				group = {
					key,
					bookTitle: row.bookTitle ?? '',
					volumeTitle: row.volumeTitle ?? '',
					coverUrl: volumeInfoByChapterId.get(row.chapterId)?.coverUrl ?? null,
					durationSeconds: 0,
					rows: []
				};
				groups.push(group);
			}
			group.rows.push(row);
			group.durationSeconds += row.durationSeconds;
		}
		return groups;
	});

	$effect(() => {
		const file = customCoverFile;
		if (!file) {
			customCoverPreviewUrl = null;
			return;
		}
		const url = URL.createObjectURL(file);
		customCoverPreviewUrl = url;
		return () => URL.revokeObjectURL(url);
	});

	// Keep the native file input in the review form in sync with a file chosen on
	// the details step (the details field itself is unmounted after replace).
	$effect(() => {
		if (!reviewCoverInput) return;
		const transfer = new DataTransfer();
		if (customCoverFile) transfer.items.add(customCoverFile);
		reviewCoverInput.files = transfer.files;
	});

	function markDirty(api: NavApi) {
		restoredDraftDirty = false;
		api.setDirty(true);
		clientError = '';
	}

	function handlePlaylistChange(next: BroadcastPlaylistRow[]) {
		playlist = next;
		clientError = '';
	}

	async function scrollTop() {
		await tick();
		const bodies = document.querySelectorAll<HTMLElement>('[data-slot="drawer-surface-body"]');
		bodies[bodies.length - 1]?.scrollTo({ top: 0, behavior: 'auto' });
	}

	async function nextFromProgram(api: NavApi) {
		clientError = '';
		if (reviewGate) {
			clientError = reviewGate;
			if (validateBroadcastSchedule({ scheduledStartAt, scheduledStartAtIso })) {
				await revealScheduleError(api);
			}
			return;
		}
		api.push('review');
		await scrollTop();
	}

	function markDirtyOnly(api: NavApi) {
		api.setDirty(true);
	}

	async function nextFromDetails(api: NavApi) {
		clientError = '';
		if (!title.trim()) {
			clientError = strings.broadcasts.formTitleRequired;
			await tick();
			titleInput?.focus({ preventScroll: true });
			return;
		}
		const error = validateBroadcastSchedule({ scheduledStartAt, scheduledStartAtIso });
		if (error) {
			clientError = error;
			await revealScheduleError(api);
			return;
		}
		api.push('program');
		await scrollTop();
	}

	async function revealScheduleError(api: NavApi) {
		if (!api.isActive('details')) api.select('details');
		await tick();
		scheduleFieldEl?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	async function handleReviewSubmit(event: SubmitEvent, api: NavApi) {
		clientError = '';
		const error = reviewGate;
		if (error) {
			event.preventDefault();
			clientError = error;
			if (!lockSchedule && validateBroadcastSchedule({ scheduledStartAt, scheduledStartAtIso })) {
				await revealScheduleError(api);
			}
		}
	}

	async function submitCreate(api: NavApi) {
		if (reviewGate) {
			clientError = reviewGate;
			return;
		}
		if (!api.isActive('review')) {
			api.select('review');
			await tick();
		}
		reviewFormEl?.requestSubmit();
	}

	function handleActiveStepChange(id: string) {
		if (id !== 'details' && id !== 'program' && id !== 'review') return;
		if (window.location.pathname !== '/broadcasts') return;
		const url = new URL(window.location.href);
		if (url.searchParams.get('step') === id) return;
		url.searchParams.set('step', id);
		window.history.replaceState(window.history.state, '', url);
	}

	$effect(() => {
		if (!browser || !draftRestored || !data || dataInitializedFor !== data) return;
		try {
			sessionStorage.setItem(
				draftKey(editing?.id),
				JSON.stringify({
					title,
					description,
					scheduledStartAt,
					playlist,
					chatEnabled,
					saveRecording,
					publishAfterEnd,
					coverUrl
				})
			);
		} catch {
			// Storage may be unavailable (private mode/quota) — the form still works.
		}
	});

	function goBack(api: NavApi) {
		clientError = '';
		api.back();
		void scrollTop();
	}

	function selectWizardStep(api: NavApi, id: string) {
		if (id === 'review' && reviewGate) {
			clientError = reviewGate;
			return;
		}
		clientError = '';
		api.select(id);
	}

	function chooseSchedule(value: string, api: NavApi) {
		scheduledStartAt = value;
		clientError = '';
		markDirtyOnly(api);
		api.back();
	}
</script>

{#snippet publishSwitch()}
	<div class="flex items-center gap-2 text-sm">
		<span id="publish-after-end-switch-label">
			{editEnded
				? strings.broadcasts.formPublishEndedLabel
				: adminStrings.broadcastsPublishAfterEnd}
		</span>
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<button
						type="button"
						aria-label={editEnded
							? strings.broadcasts.formPublishEndedHelpAria
							: strings.broadcasts.formPublishAfterEndHelpAria}
						class="inline-grid size-5 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						{...props}
					>
						<CircleHelp class="h-3.5 w-3.5" aria-hidden="true" />
					</button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content sideOffset={4} class="max-w-xs">
				{editEnded
					? strings.broadcasts.formPublishEndedHelp
					: strings.broadcasts.formPublishAfterEndHelp}
			</Tooltip.Content>
		</Tooltip.Root>
		<Switch
			bind:checked={publishAfterEnd}
			disabled={!editEnded && !saveRecording}
			aria-labelledby="publish-after-end-switch-label"
		/>
	</div>
{/snippet}

{#snippet details(api: NavApi)}
	{#if loading}
		<BroadcastFormSkeleton />
	{:else if error}
		<div class="min-w-0 space-y-4">
			<Alert variant="error">{error}</Alert>
			<div class="flex flex-wrap gap-2">
				{#if onRetry}
					<Button
						type="button"
						onclick={() => {
							clientError = '';
							onRetry?.();
						}}
					>
						{strings.broadcasts.formDrawerRetry}
					</Button>
				{/if}
				<Button type="button" variant="outline" onclick={() => api.close()}>
					{strings.common.close}
				</Button>
			</div>
		</div>
	{:else if !data}
		<BroadcastFormSkeleton />
	{:else if data.hasActive}
		<div class="rounded-2xl border border-warning-500/30 bg-warning-500/10 p-5">
			<p class="text-sm font-semibold">{strings.broadcasts.alreadyHasActiveTitle}</p>
			<p class="mt-1 text-xs text-muted-foreground">{strings.broadcasts.alreadyHasActiveDesc}</p>
			<div class="mt-3 flex flex-wrap gap-2">
				<Button href={resolve('/broadcasts')} variant="outline" size="sm">
					{strings.broadcasts.toMyBroadcastsBtn}
				</Button>
				<Button type="button" variant="ghost" size="sm" onclick={() => (open = false)}>
					{strings.common.close}
				</Button>
			</div>
		</div>
	{:else}
		<form
			novalidate
			class="min-w-0 space-y-5"
			onsubmit={(event) => {
				event.preventDefault();
				void nextFromDetails(api);
			}}
		>
			<div class="grid min-w-0 gap-4 sm:grid-cols-2">
				<div
					class="grid min-w-0 gap-3 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:gap-4"
				>
					<label class="min-w-0 space-y-1">
						<Label class="text-xs">{strings.broadcasts.formTitleLabel}</Label>
						<Input
							bind:ref={titleInput}
							name="title"
							maxlength={255}
							required
							bind:value={title}
							oninput={() => markDirty(api)}
							placeholder={strings.broadcasts.formTitlePlaceholder}
						/>
					</label>
					<div class="min-w-0 space-y-1">
						<DateTimePickerField
							name="scheduledStartAt"
							label={strings.broadcasts.formStartLocal}
							mode="datetime"
							value={scheduledStartAt}
							displayValue={scheduleDisplay}
							inputValue={scheduleInputValue}
							open={api.isActive('schedule')}
							required
							disabled={lockSchedule}
							onopen={() => api.push('schedule')}
						/>
						{#if lockSchedule}
							<p class="text-[11px] text-muted-foreground">
								{strings.broadcasts.editScheduleLockedNote}
							</p>
						{/if}
					</div>
				</div>
				<label class="min-w-0 space-y-1 sm:col-span-2">
					<Label class="text-xs">{strings.broadcasts.formDescLabel}</Label>
					<Textarea
						name="description"
						class="[field-sizing:fixed] max-w-full resize-none"
						rows={4}
						maxlength={4000}
						bind:value={description}
						oninput={() => markDirty(api)}
						placeholder={strings.broadcasts.formDescPlaceholder}
					/>
				</label>
			</div>
			<div class="min-w-0 space-y-2">
				<p class="text-xs font-medium">{strings.broadcasts.formCoverLabel}</p>
				<button
					type="button"
					aria-haspopup="dialog"
					class="flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3 text-left transition hover:border-primary/40 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onclick={() => api.push('cover')}
				>
					{#if customCoverFile ? customCoverPreviewUrl : coverUrl}
						<img
							src={customCoverFile ? customCoverPreviewUrl : coverUrl}
							alt=""
							class="h-14 w-auto max-w-24 shrink-0 rounded-lg object-contain"
						/>
					{:else}
						<span
							class="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground"
						>
							<ImageOff class="h-5 w-5" />
						</span>
					{/if}
					<span class="min-w-0 flex-1">
						<span class="block text-sm font-semibold">{strings.broadcasts.formCoverLabel}</span>
						<span class="block truncate text-xs text-muted-foreground">{coverTriggerLabel}</span>
					</span>
					<ChevronRight class="size-4 shrink-0 text-muted-foreground" />
				</button>
			</div>
			{#if lockSettings}
				<Alert variant="info">{strings.broadcasts.editEndedOnlyNote}</Alert>
				{@render publishSwitch()}
			{:else}
				<div onchange={() => markDirty(api)} class="space-y-3">
					<BroadcastFormChecks bind:chatEnabled bind:saveRecording />
					{@render publishSwitch()}
				</div>
			{/if}
			{#if flowError}<Alert variant="error">{flowError}</Alert>{/if}
		</form>
	{/if}
{/snippet}

{#snippet program(api: NavApi)}
	{#if loading || !data}
		<BroadcastFormSkeleton />
	{:else if error}
		<div class="min-w-0 space-y-4">
			<Alert variant="error">{error}</Alert>
			<div class="flex flex-wrap gap-2">
				{#if onRetry}
					<Button
						type="button"
						onclick={() => {
							clientError = '';
							onRetry?.();
						}}
					>
						{strings.broadcasts.formDrawerRetry}
					</Button>
				{/if}
				<Button type="button" variant="outline" onclick={() => api.close()}>
					{strings.common.close}
				</Button>
			</div>
		</div>
	{:else if data.hasActive}
		<div class="rounded-2xl border border-warning-500/30 bg-warning-500/10 p-5">
			<p class="text-sm font-semibold">{strings.broadcasts.alreadyHasActiveTitle}</p>
			<p class="mt-1 text-xs text-muted-foreground">{strings.broadcasts.alreadyHasActiveDesc}</p>
			<div class="mt-3 flex flex-wrap gap-2">
				<Button href={resolve('/broadcasts')} variant="outline" size="sm">
					{strings.broadcasts.toMyBroadcastsBtn}
				</Button>
				<Button type="button" variant="ghost" size="sm" onclick={() => (open = false)}>
					{strings.common.close}
				</Button>
			</div>
		</div>
	{:else if lockProgram}
		<Alert variant="info">{strings.broadcasts.editEndedOnlyNote}</Alert>
	{:else}
		<div class="min-w-0 space-y-5">
			{#if lockedChapterIds.length > 0}
				<Alert variant="info">{strings.broadcasts.editLiveLockedChaptersNote}</Alert>
			{/if}
			<BroadcastPlaylistEditor
				{library}
				items={playlist}
				onChange={(next) => {
					handlePlaylistChange(next);
					markDirtyOnly(api);
				}}
				onOpenChapterPicker={() => api.push('chapters')}
				showHeading={false}
				{lockedChapterIds}
			/>
			{#if flowError}<Alert variant="error">{flowError}</Alert>{/if}
		</div>
	{/if}
{/snippet}

{#snippet review(api: NavApi)}
	{#if editing && !editing.startedAt && !editing.endedAt && !editing.cancelledAt}
		<form method="POST" action="?/cancelBroadcast" class="mb-3">
			<input type="hidden" name="id" value={editing.id} />
			<Button type="submit" variant="outline" size="sm">
				{strings.broadcasts.cancelBroadcastBtn}
			</Button>
		</form>
	{/if}
	<form
		bind:this={reviewFormEl}
		class="min-w-0 space-y-5"
		method="POST"
		enctype="multipart/form-data"
		action={formAction}
		onsubmit={(event) => handleReviewSubmit(event, api)}
	>
		{#if editing}<input type="hidden" name="id" value={editing.id} />{/if}
		<input type="hidden" name="editorMode" value={mode} />
		<input type="hidden" name="title" value={title} />
		<input type="hidden" name="description" value={description} />
		<input type="hidden" name="scheduledStartAt" value={scheduledStartAt} />
		<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
		<input type="hidden" name="items" value={serializedPlaylist} />
		<input type="hidden" name="coverUrl" value={coverUrl} />
		<input type="hidden" name="removeCover" value={coverUrl ? 'false' : 'true'} />
		<input type="hidden" name="chatEnabled" value={chatEnabled ? 'true' : 'false'} />
		<input type="hidden" name="keepRecording" value={saveRecording ? 'true' : 'false'} />
		<input type="hidden" name="saveRecording" value={saveRecording ? 'true' : 'false'} />
		<input type="hidden" name="publishAfterEnd" value={publishAfterEnd ? 'true' : 'false'} />
		<input
			bind:this={reviewCoverInput}
			class="sr-only"
			type="file"
			name="coverFile"
			tabindex="-1"
			aria-hidden="true"
		/>

		<div class="grid min-w-0 items-start gap-4 md:grid-cols-2">
			<div class="min-w-0">
				<div class="hidden items-start justify-between gap-3 max-[620px]:flex">
					<div>
						<h3 class="text-sm font-semibold">{strings.broadcasts.formStepProgram}</h3>
						<p class="mt-1 text-sm text-muted-foreground">
							{resolvedPlaylist.length}
							{pluralRu(resolvedPlaylist.length, ...strings.broadcasts.programChapterForms)} · {formatBroadcastDuration(
								totalDuration
							)}
						</p>
					</div>
					<div class="shrink-0">
						{#if customCoverFile ? customCoverPreviewUrl : coverUrl}
							<img
								src={customCoverFile ? customCoverPreviewUrl : coverUrl}
								alt=""
								class="h-16 w-auto max-w-24 rounded-lg object-contain"
							/>
						{:else}
							<span class="text-xs text-muted-foreground"
								>{strings.broadcasts.formNoCoverOption}</span
							>
						{/if}
					</div>
				</div>
				{#if reviewProgramGroups.length > 0}
					<div class="mt-3 space-y-3">
						{#each reviewProgramGroups as group (group.key)}
							<section class="flex min-w-0 items-start gap-3">
								{#if group.coverUrl}
									<img
										src={group.coverUrl}
										alt=""
										class="h-16 w-auto max-w-12 shrink-0 rounded-md border border-border/50 object-contain"
									/>
								{/if}
								<div class="min-w-0 flex-1">
									<div class="flex items-baseline justify-between gap-2">
										<h4 class="text-xs font-semibold">
											{group.bookTitle}
											{#if group.volumeTitle}
												<span class="font-normal text-muted-foreground">
													· {group.volumeTitle}</span
												>
											{/if}
										</h4>
										<span class="shrink-0 text-[11px] text-muted-foreground"
											>{formatBroadcastDuration(group.durationSeconds)}</span
										>
									</div>
									<ol class="mt-1 space-y-1 text-xs text-muted-foreground">
										{#each group.rows as row (row.key)}
											<li class="flex min-w-0 items-start justify-between gap-3">
												<span class="min-w-0 break-words">{row.title}</span>
												<span class="shrink-0 tabular-nums"
													>{formatBroadcastDuration(row.durationSeconds)}</span
												>
											</li>
										{/each}
									</ol>
								</div>
							</section>
						{/each}
					</div>
				{/if}
			</div>
			<div class="flex min-w-0 flex-col items-end max-[620px]:hidden">
				<h3 class="text-base font-semibold">{strings.broadcasts.formCoverLabel}</h3>
				{#if customCoverFile ? customCoverPreviewUrl : coverUrl}
					<div class="mt-3 flex w-full min-w-0 flex-col items-end gap-2">
						<img
							src={customCoverFile ? customCoverPreviewUrl : coverUrl}
							alt={strings.broadcasts.coverAlt}
							class="h-auto max-h-80 w-auto max-w-full rounded-xl object-contain"
						/>
						{#if customCoverFile}
							<p class="max-w-full min-w-0 truncate text-right text-xs text-muted-foreground">
								{customCoverFile.name}
							</p>
						{/if}
					</div>
				{:else}
					<p class="mt-2 text-xs text-muted-foreground">{strings.broadcasts.formNoCoverOption}</p>
				{/if}
			</div>
		</div>

		{#if flowError}<Alert variant="error">{flowError}</Alert>{/if}
	</form>
{/snippet}

{#snippet chapters(api: NavApi)}
	<BroadcastChapterPickerContent
		bind:this={chapterPickerRef}
		onSelectionChange={(count) => (chapterPickerCount = count)}
		{library}
		remaining={Math.max(0, MAX_BROADCAST_ITEMS - playlist.length)}
		mode="edit"
		initialSelectedIds={playlist.map((item) => item.chapterId)}
		disabledChapterIds={lockedChapterIds}
		onAdd={(ids) => {
			const merged = mergePlaylistSelection(playlist, ids, MAX_BROADCAST_ITEMS, () =>
				crypto.randomUUID()
			);
			if (merged.changed) {
				handlePlaylistChange(merged.items);
				markDirtyOnly(api);
			}
			if (initialStep === 'chapters') api.push('program');
			else api.back();
		}}
	/>
{/snippet}

{#snippet schedule(api: NavApi)}
	<BroadcastScheduleLevel
		bind:this={schedulePickerRef}
		value={scheduledStartAt}
		onConfirm={(next) => chooseSchedule(next, api)}
		onCancel={() => goBack(api)}
	/>
{/snippet}

{#snippet cover(api: NavApi)}
	<div class="min-w-0" oninput={() => markDirty(api)} onchange={() => markDirty(api)}>
		<BroadcastCoverField
			{coverOptions}
			uploadsEnabled={coverUploadsEnabled}
			maxBytes={coverMaxBytes}
			{editingCoverUrl}
			bind:coverUrl
			bind:file={customCoverFile}
			onChange={() => {
				markDirty(api);
				api.back();
			}}
		/>

		{#if mode === 'admin'}
			<Button
				type="button"
				variant="outline"
				size="sm"
				class="mt-2 w-full justify-center gap-1.5 sm:w-auto"
				onclick={() => (coverR2PickerOpen = true)}
			>
				Выбрать любое изображение из R2
			</Button>
			<R2FilePicker
				bind:open={coverR2PickerOpen}
				type="image"
				title="Обложка трансляции"
				onSelect={(file) => {
					coverUrl = file.url;
					customCoverFile = null;
					coverR2PickerOpen = false;
					markDirty(api);
					api.back();
				}}
			/>
		{/if}
	</div>
{/snippet}

{#snippet detailsFooter(api: NavApi)}
	<div class="flex w-full flex-wrap items-center gap-2 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			variant="ghost"
			size="sm"
			class="max-[620px]:hidden"
			onclick={() => api.close()}
		>
			{strings.common.cancel}
		</Button>
		<Button
			type="button"
			size="sm"
			class="ml-auto justify-center gap-1.5 max-[620px]:ml-0 max-[620px]:w-full"
			onclick={() => void nextFromDetails(api)}
		>
			{strings.broadcasts.formNextProgram}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

{#snippet programFooter(api: NavApi)}
	<div class="flex w-full flex-wrap items-center gap-2 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			variant="ghost"
			size="sm"
			class="max-[620px]:hidden"
			onclick={() => goBack(api)}
		>
			{strings.broadcasts.formBackDetails}
		</Button>
		<Button
			type="button"
			size="sm"
			class="ml-auto justify-center gap-1.5 max-[620px]:ml-0 max-[620px]:w-full"
			onclick={() => void nextFromProgram(api)}
		>
			{strings.broadcasts.formNextReview}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

{#snippet reviewFooter(api: NavApi)}
	<div class="flex w-full flex-wrap items-center gap-2 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			variant="ghost"
			size="sm"
			class="max-[620px]:hidden"
			onclick={() => goBack(api)}
		>
			{strings.broadcasts.formBackProgram}
		</Button>
		<Button
			type="button"
			size="sm"
			class="ml-auto justify-center gap-1.5 max-[620px]:ml-0 max-[620px]:w-full"
			onclick={() => reviewFormEl?.requestSubmit()}
		>
			{editing
				? strings.broadcasts.formSaveChanges
				: mode === 'admin'
					? adminStrings.broadcastsCreateBtn
					: strings.broadcasts.formCreateShort}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

{#snippet coverFooter(api: NavApi)}
	<div class="flex w-full items-center gap-3 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			size="sm"
			class="w-full justify-center gap-1.5"
			onclick={() => api.back()}
		>
			{strings.common.done}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

{#snippet desktopWizardHeader(api: NavApi)}
	<ol
		class="mb-2 flex items-stretch gap-1.5 rounded-2xl p-1.5"
		aria-label={strings.broadcasts.formStepsAria}
	>
		{#each wizardSteps as step (step.id)}
			{@const active = api.isActive(step.id)}
			<li class="min-w-0 flex-1">
				<button
					type="button"
					aria-current={active ? 'step' : undefined}
					class="flex w-full items-center justify-center gap-2.5 rounded-full border px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition {active
						? 'border-transparent bg-primary text-primary-foreground'
						: 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'} disabled:cursor-not-allowed disabled:opacity-50"
					disabled={step.id === 'review' && Boolean(reviewGate)}
					onclick={() => selectWizardStep(api, step.id)}
				>
					{step.label}
				</button>
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet desktopWizardAside(api: NavApi)}
	<div class="sticky top-4 flex flex-col gap-4">
		<Card class="gap-0 rounded-3xl p-5">
			<h2 class="text-2xl leading-tight font-bold">
				{title.trim() || strings.broadcasts.formTitlePlaceholder}
			</h2>
			<dl class="mt-4 space-y-0 text-xs">
				<div class="flex items-start justify-between gap-3 border-t border-border py-2">
					<dt class="text-muted-foreground">{strings.broadcasts.formStepProgram}</dt>
					<dd class="text-right">
						{resolvedPlaylist.length}
						{pluralRu(resolvedPlaylist.length, ...strings.broadcasts.programChapterForms)} · {totalDuration >
						0
							? formatBroadcastDuration(totalDuration)
							: '0 сек'}
					</dd>
				</div>
				<div class="flex items-start justify-between gap-3 border-t border-border py-2">
					<dt class="text-muted-foreground">{strings.broadcasts.summaryStart}</dt>
					<dd class="text-right">{summaryStartDisplay}</dd>
				</div>
				<div class="flex items-start justify-between gap-3 border-t border-border py-2">
					<dt class="text-muted-foreground">{strings.broadcasts.summaryAccess}</dt>
					<dd class="text-right">{strings.broadcasts.communityBroadcastBadge}</dd>
				</div>
			</dl>
		</Card>
		{@render desktopWizardFooter(api)}
		<section class="px-1.5">
			<h3 class="text-sm font-bold">{strings.broadcasts.whatsAvailableTitle}</h3>
			<ul class="mt-2 list-disc space-y-1.5 pl-4 text-xs text-muted-foreground">
				{#each data?.whatsAvailableItems ?? [] as item (item)}
					<li>{item}</li>
				{/each}
			</ul>
			<p class="mt-3 text-[11px] leading-relaxed text-muted-foreground">
				{strings.broadcasts.formLimitsHint}
			</p>
		</section>
	</div>
{/snippet}

{#snippet chaptersFooter()}
	<div class="px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			class="w-full justify-center"
			disabled={chapterPickerCount === 0}
			onclick={() => chapterPickerRef?.confirm()}
		>
			{#if chapterPickerCount > 0}
				{strings.broadcasts.pickAction}
				{chapterPickerCount}
				{pluralRu(chapterPickerCount, ...strings.broadcasts.programChapterForms)}
			{:else}
				{strings.broadcasts.pickAction}
			{/if}
		</Button>
	</div>
{/snippet}

{#snippet scheduleFooter()}
	<div class="px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			class="w-full justify-center"
			onclick={() => schedulePickerRef?.confirm()}
		>
			{strings.broadcasts.pickAction}
		</Button>
	</div>
{/snippet}

{#snippet desktopWizardFooter(api: NavApi)}
	<div class="flex w-full flex-col gap-2">
		<Button
			type="button"
			variant="outline"
			class="w-full justify-center"
			onclick={() => api.close()}
		>
			{strings.common.cancel}
		</Button>
		<Button
			type="button"
			class="w-full justify-center gap-1.5"
			disabled={Boolean(reviewGate)}
			title={reviewGate || undefined}
			onclick={() => void submitCreate(api)}
		>
			{editing
				? strings.broadcasts.formSaveChanges
				: mode === 'admin'
					? adminStrings.broadcastsCreateBtn
					: strings.broadcasts.formCreateShort}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

<AdaptiveNavigator
	bind:open
	initialId={initialStepId}
	ariaLabel={strings.broadcasts.formStepsAria}
	onClose={() => onClose?.()}
	desktopVariant="wizard"
	desktopHeader={desktopWizardHeader}
	desktopAside={desktopWizardAside}
	desktopFooter={desktopWizardFooter}
	onActiveChange={handleActiveStepChange}
	onDiscard={() => {
		restoredDraftDirty = false;
		resetDraft();
	}}
	forceDirty={restoredDraftDirty}
	items={[
		{
			id: 'details',
			title: strings.broadcasts.formStepDetails,
			description: data && !data.hasActive ? strings.broadcasts.formDetailsHint : undefined,
			isRoot: true,
			content: details,
			...(data && !data.hasActive ? { footer: detailsFooter } : {}),
			mobile: { presentation: 'replace' },
			desktop: { presentation: 'tab' }
		},
		...(data && !data.hasActive
			? [
					{
						id: 'program',
						title:
							mode === 'admin'
								? adminStrings.broadcastsProgramLabel
								: strings.broadcasts.formStepProgram,
						description: strings.broadcasts.formProgramHint,
						isRoot: true,
						content: program,
						footer: programFooter,
						mobile: { presentation: 'replace' },
						desktop: { presentation: 'tab' }
					},
					{
						id: 'chapters',
						title: strings.broadcasts.programDialogTitle,
						description: strings.broadcasts.programDialogDescription,
						content: chapters,
						footer: chaptersFooter,
						mobile: { presentation: 'replace' },
						desktop: { presentation: 'modal' },
						widthClass: 'sm:max-w-[760px]'
					},
					{
						id: 'review',
						title: strings.broadcasts.formStepReview,
						description: strings.broadcasts.formReviewHint,
						isRoot: true,
						content: review,
						footer: reviewFooter,
						mobile: { presentation: 'replace' },
						desktop: { presentation: 'tab' }
					},
					{
						id: 'cover',
						title: strings.broadcasts.formCoverLabel,
						content: cover,
						footer: coverFooter,
						mobile: { presentation: 'stack' },
						desktop: { presentation: 'modal' },
						widthClass: 'sm:max-w-3xl'
					},
					{
						id: 'schedule',
						title: strings.ui.pickDateTime,
						content: schedule,
						footer: scheduleFooter,
						mobile: { presentation: 'stack' },
						desktop: { presentation: 'modal' },
						widthClass: 'sm:max-w-2xl'
					}
				]
			: [])
	] as NavItem[]}
/>
