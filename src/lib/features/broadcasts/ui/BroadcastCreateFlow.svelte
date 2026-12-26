<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { tick } from 'svelte';
	import { ArrowRight, ChevronRight, ImageOff } from '@lucide/svelte';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { DateTimePickerField } from '$lib/shared/ui/date-time-picker-parts';
	import {
		formatPickerDateDisplay,
		formatPickerDateValue,
		parsePickerDateString
	} from '$lib/shared/ui/date-time-picker-utils';
	import { BroadcastPlaylistEditor } from '$lib/widgets/broadcast-playlist-editor';
	import { AdaptiveNavigator, type NavApi, type NavItem } from '$lib/widgets/adaptive-navigation';
	import { strings } from '$lib/shared/constants';
	import {
		buildInitialBroadcastPlaylist,
		resolveBroadcastPlaylist,
		serializeBroadcastPlaylist,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import {
		formatBroadcastDuration,
		formatLocalDateTimeInput,
		getLocalTimeZoneLabel,
		localDateTimeInputToIso,
		pluralRu
	} from '$lib/shared/lib/utils';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';
	import BroadcastCoverField from './list-parts/BroadcastCoverField.svelte';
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
	}

	let {
		data,
		loading = false,
		error = '',
		onRetry,
		open = $bindable(false),
		onClose
	}: Props = $props();

	let library = $state<BroadcastsNewPageData['library']>([]);
	let editing = $state<BroadcastsNewPageData['editing']>(null);
	let coverOptions = $state<BroadcastsNewPageData['coverOptions']>([]);
	let coverUploadsEnabled = $state(true);
	let coverMaxBytes = $state(15 * 1024 * 1024);
	let editingCoverUrl = $state('');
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
	let coverUrl = $state('');
	let customCoverFile = $state<File | null>(null);
	let customCoverPreviewUrl = $state<string | null>(null);
	let reviewCoverInput = $state<HTMLInputElement | null>(null);
	let titleInput = $state<HTMLInputElement | null>(null);
	let reviewFormEl = $state<HTMLFormElement | null>(null);
	let clientError = $state('');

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
		coverUrl = next.editing?.coverUrl ?? '';
		clientError = '';
	});
	const scheduledStartAtIso = $derived(browser ? localDateTimeInputToIso(scheduledStartAt) : '');
	const scheduleDate = $derived(parsePickerDateString(scheduledStartAt) ?? new Date());
	const scheduleDisplay = $derived(formatPickerDateDisplay(scheduleDate, 'datetime'));
	const scheduleInputValue = $derived(formatPickerDateValue(scheduleDate, 'datetime'));
	const timeZoneLabel = $derived(browser ? getLocalTimeZoneLabel(scheduledStartAt) : '');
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
		resolve('/broadcasts/new') + '?/' + (editing ? 'updateBroadcast' : 'createBroadcast')
	);
	const flowError = $derived(clientError || page.form?.error?.trim() || '');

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
			return;
		}
		api.push('program');
		await scrollTop();
	}

	async function nextFromProgram(api: NavApi) {
		clientError = '';
		if (resolvedPlaylist.length === 0) {
			clientError = strings.broadcasts.programEmptyError;
			return;
		}
		if (resolvedPlaylist.some((row) => !row.available)) {
			clientError = strings.broadcasts.programUnavailableError;
			return;
		}
		api.push('review');
		await scrollTop();
	}

	function handleReviewSubmit(event: SubmitEvent) {
		clientError = '';
		const error = validateBroadcastForm(
			{ scheduledStartAt, scheduledStartAtIso },
			resolvedPlaylist
		);
		if (error) {
			event.preventDefault();
			clientError = error;
		}
	}

	function goBack(api: NavApi) {
		clientError = '';
		api.back();
		void scrollTop();
	}

	function chooseSchedule(value: string, api: NavApi) {
		scheduledStartAt = value;
		clientError = '';
		api.back();
	}
</script>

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
				<label class="min-w-0 space-y-1 sm:col-span-2">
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
						label={timeZoneLabel
							? strings.broadcasts.formStartWithTz(timeZoneLabel)
							: strings.broadcasts.formStartLocal}
						mode="datetime"
						value={scheduledStartAt}
						displayValue={scheduleDisplay}
						inputValue={scheduleInputValue}
						open={api.isActive('schedule')}
						required
						onopen={() => api.push('schedule')}
					/>
				</div>
				<div class="min-w-0 space-y-1">
					<p class="text-xs font-medium">
						{strings.broadcasts.programTotalDuration(formatBroadcastDuration(totalDuration))}
					</p>
					<p class="text-xs text-muted-foreground">
						{resolvedPlaylist.length}
						{strings.broadcasts.programChapterForms[0]}
					</p>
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
							class="h-14 w-24 shrink-0 rounded-lg object-cover"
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
			<div onchange={() => markDirty(api)}>
				<BroadcastFormChecks bind:chatEnabled bind:saveRecording />
			</div>
			{#if flowError}<Alert variant="error">{flowError}</Alert>{/if}
		</form>
	{/if}
{/snippet}

{#snippet program()}
	<div class="min-w-0 space-y-5">
		<BroadcastPlaylistEditor
			{library}
			items={playlist}
			onChange={handlePlaylistChange}
			showHeading={false}
		/>
		{#if flowError}<Alert variant="error">{flowError}</Alert>{/if}
	</div>
{/snippet}

{#snippet review()}
	<form
		bind:this={reviewFormEl}
		class="min-w-0 space-y-5"
		method="POST"
		enctype="multipart/form-data"
		action={formAction}
		onsubmit={handleReviewSubmit}
	>
		{#if editing}<input type="hidden" name="id" value={editing.id} />{/if}
		<input type="hidden" name="scheduledStartAt" value={scheduledStartAt} />
		<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
		<input type="hidden" name="items" value={serializedPlaylist} />
		<input type="hidden" name="coverUrl" value={coverUrl} />
		<input type="hidden" name="removeCover" value={coverUrl ? 'false' : 'true'} />
		<input type="hidden" name="chatEnabled" value={chatEnabled ? 'true' : 'false'} />
		<input type="hidden" name="keepRecording" value={saveRecording ? 'true' : 'false'} />
		<input
			bind:this={reviewCoverInput}
			class="sr-only"
			type="file"
			name="coverFile"
			tabindex="-1"
			aria-hidden="true"
		/>

		<div class="grid min-w-0 gap-4 md:grid-cols-2">
			<div class="min-w-0 rounded-2xl border border-border/70 bg-muted/20 p-4">
				<h3 class="text-sm font-semibold">{strings.broadcasts.formStepProgram}</h3>
				<p class="mt-1 text-sm text-muted-foreground">
					{resolvedPlaylist.length}
					{pluralRu(resolvedPlaylist.length, ...strings.broadcasts.programChapterForms)} · {formatBroadcastDuration(
						totalDuration
					)}
				</p>
				{#if resolvedPlaylist.length > 0}
					<ol class="mt-3 space-y-1 text-xs text-muted-foreground">
						{#each resolvedPlaylist as row, index (row.key)}
							<li class="truncate">{index + 1}. {row.title}</li>
						{/each}
					</ol>
				{/if}
			</div>
			<div class="min-w-0 rounded-2xl border border-border/70 bg-muted/20 p-4">
				<h3 class="text-sm font-semibold">{strings.broadcasts.formStepDetails}</h3>
				<dl class="mt-2 space-y-1 text-xs text-muted-foreground">
					<div class="flex min-w-0 gap-2">
						<dt>{strings.broadcasts.formTitleLabel}:</dt>
						<dd class="min-w-0 break-words text-foreground">{title}</dd>
					</div>
					<div class="flex min-w-0 gap-2">
						<dt>{strings.broadcasts.formStartLocal}:</dt>
						<dd class="min-w-0 break-words text-foreground">{scheduleDisplay}</dd>
					</div>
				</dl>
			</div>
			<div class="min-w-0 rounded-2xl border border-border/70 bg-muted/20 p-4 md:col-span-2">
				<h3 class="text-sm font-semibold">{strings.broadcasts.formCoverLabel}</h3>
				{#if customCoverFile ? customCoverPreviewUrl : coverUrl}
					<div class="mt-3 flex min-w-0 items-center gap-3">
						<img
							src={customCoverFile ? customCoverPreviewUrl : coverUrl}
							alt={strings.broadcasts.coverAlt}
							class="h-24 w-40 shrink-0 rounded-lg object-cover"
						/>
						{#if customCoverFile}
							<p class="min-w-0 truncate text-xs text-muted-foreground">{customCoverFile.name}</p>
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

{#snippet schedule(api: NavApi)}
	<BroadcastScheduleLevel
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
			onChange={() => markDirty(api)}
		/>
	</div>
{/snippet}

{#snippet detailsFooter(api: NavApi)}
	<div class="flex w-full items-center gap-3 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			size="sm"
			class="w-full justify-center gap-1.5"
			onclick={() => void nextFromDetails(api)}
		>
			{strings.broadcasts.formNextProgram}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

{#snippet programFooter(api: NavApi)}
	<div class="flex w-full items-center gap-3 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			size="sm"
			class="w-full justify-center gap-1.5"
			onclick={() => void nextFromProgram(api)}
		>
			{strings.broadcasts.formNextReview}
			<ArrowRight class="h-4 w-4" />
		</Button>
	</div>
{/snippet}

{#snippet reviewFooter()}
	<div class="flex w-full items-center gap-3 px-4 pt-4 pb-4 sm:px-0 sm:pb-0">
		<Button
			type="button"
			size="sm"
			class="w-full justify-center gap-1.5"
			onclick={() => reviewFormEl?.requestSubmit()}
		>
			{editing ? strings.broadcasts.formSaveChanges : strings.broadcasts.formCreateShort}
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

<AdaptiveNavigator
	bind:open
	initialId="details"
	ariaLabel={strings.broadcasts.formStepsAria}
	onClose={() => onClose?.()}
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
						title: strings.broadcasts.formStepProgram,
						description: strings.broadcasts.formProgramHint,
						isRoot: true,
						content: program,
						footer: programFooter,
						mobile: { presentation: 'replace' },
						desktop: { presentation: 'tab' }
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
						mobile: { presentation: 'stack' },
						desktop: { presentation: 'modal' },
						widthClass: 'sm:max-w-2xl'
					}
				]
			: [])
	] as NavItem[]}
/>
