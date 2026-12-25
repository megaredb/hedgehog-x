<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { tick, untrack } from 'svelte';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { Check } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { BroadcastPlaylistEditor } from '$lib/widgets/broadcast-playlist-editor';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import {
		buildInitialBroadcastPlaylist,
		resolveBroadcastPlaylist,
		serializeBroadcastPlaylist,
		type BroadcastPlaylistEditingItem,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import {
		formatBroadcastDuration,
		formatLocalDateTimeInput,
		getLocalTimeZoneLabel,
		localDateTimeInputToIso,
		pluralRu
	} from '$lib/shared/lib/utils';
	import BroadcastCoverField from './list-parts/BroadcastCoverField.svelte';
	import BroadcastFormFooter from './list-parts/BroadcastFormFooter.svelte';
	import BroadcastFormChecks from './list-parts/BroadcastFormChecks.svelte';
	import { validateBroadcastForm, validateBroadcastSchedule } from './list-parts/broadcast-form';

	interface Editing {
		id: string;
		chapterId: string;
		title: string;
		description: string | null;
		coverUrl: string | null;
		scheduledStartAt: string;
		versionId: string;
		items?: BroadcastPlaylistEditingItem[];
		chatEnabled: boolean;
		saveRecording: boolean;
	}

	interface Props {
		library: PickerBook[];
		editing: Editing | null;
		coverOptions?: Array<{ url: string; label: string }>;
		coverUploadsEnabled?: boolean;
		coverMaxBytes?: number;
		onStepChange?: (step: number) => void;
		onDirtyChange?: (dirty: boolean) => void;
		hideFooter?: boolean;
		hideSteps?: boolean;
	}

	let {
		library,
		editing,
		coverOptions = [],
		coverUploadsEnabled = true,
		coverMaxBytes = 15 * 1024 * 1024,
		onStepChange,
		onDirtyChange,
		hideFooter = false,
		hideSteps = false
	}: Props = $props();

	function localInput(value: Date | string): string {
		return formatLocalDateTimeInput(value, browser ? undefined : 'Europe/Moscow');
	}

	const defaultStart = localInput(new Date(Date.now() + 15 * 60 * 1000));
	let scheduledStartAt = $state(
		untrack(() => (editing ? localInput(editing.scheduledStartAt) : defaultStart))
	);
	const scheduledStartAtIso = $derived(browser ? localDateTimeInputToIso(scheduledStartAt) : '');
	const formAction = $derived(
		`${resolve('/broadcasts/new')}?/${editing ? 'updateBroadcast' : 'createBroadcast'}`
	);
	const timeZoneLabel = $derived(browser ? getLocalTimeZoneLabel(scheduledStartAt) : '');
	let clientError = $state('');
	let errorEl: HTMLParagraphElement | null = $state(null);
	let titleInput = $state<HTMLInputElement | null>(null);
	let formEl = $state<HTMLFormElement | null>(null);
	let lastServerError = '';
	let playlist = $state<BroadcastPlaylistRow[]>(
		untrack(() => buildInitialBroadcastPlaylist(editing))
	);
	const serializedPlaylist = $derived(serializeBroadcastPlaylist(playlist));
	const resolvedPlaylist = $derived(resolveBroadcastPlaylist(library, playlist));
	const totalDuration = $derived(
		resolvedPlaylist.reduce((sum, row) => sum + row.durationSeconds, 0)
	);
	let title = $state(untrack(() => editing?.title ?? ''));
	let description = $state(untrack(() => editing?.description ?? ''));
	let customCoverFile = $state<File | null>(null);
	let customCoverPreviewUrl = $state<string | null>(null);
	let coverUrl = $state(untrack(() => editing?.coverUrl ?? ''));
	const editingCoverUrl = untrack(() => editing?.coverUrl ?? '');
	let step = $state(1);
	let dirty = $state(false);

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
	const stepItems = [
		{ number: 1, label: strings.broadcasts.formStepDetails },
		{ number: 2, label: strings.broadcasts.formStepProgram },
		{ number: 3, label: strings.broadcasts.formStepReview }
	] as const;

	function markDirty() {
		dirty = true;
	}

	$effect(() => {
		onStepChange?.(step);
	});

	$effect(() => {
		onDirtyChange?.(dirty);
	});

	function handlePlaylistChange(next: BroadcastPlaylistRow[]) {
		playlist = next;
		markDirty();
		clientError = '';
	}

	const DRAWER_BODY_SELECTOR = '[data-slot="bottom-drawer-body"]';

	function scrollElementWithin(
		element: HTMLElement | null,
		block: 'start' | 'center',
		behavior: ScrollBehavior
	) {
		if (!element) return;
		const scroller = element.closest<HTMLElement>(DRAWER_BODY_SELECTOR);
		if (!scroller) {
			element.scrollIntoView({ block, behavior });
			return;
		}
		const elementRect = element.getBoundingClientRect();
		const scrollerRect = scroller.getBoundingClientRect();
		const offset = elementRect.top - scrollerRect.top;
		const centerOffset = block === 'center' ? (scroller.clientHeight - elementRect.height) / 2 : 0;
		scroller.scrollTo({
			top: Math.max(0, scroller.scrollTop + offset - centerOffset),
			behavior
		});
	}

	async function scrollFormTop() {
		await tick();
		scrollElementWithin(formEl, 'start', 'auto');
	}

	async function revealError() {
		await tick();
		scrollElementWithin(errorEl, 'center', 'smooth');
		errorEl?.focus({ preventScroll: true });
	}

	function playlistError(): string | null {
		if (resolvedPlaylist.length === 0) return strings.broadcasts.programEmptyError;
		if (resolvedPlaylist.some((row) => !row.available)) {
			return strings.broadcasts.programUnavailableError;
		}
		return null;
	}

	async function goNext() {
		clientError = '';
		if (step === 1) {
			if (!title.trim()) {
				clientError = strings.broadcasts.formTitleRequired;
				await revealError();
				titleInput?.focus({ preventScroll: true });
				return;
			}
			const error = validateBroadcastSchedule({ scheduledStartAt, scheduledStartAtIso });
			if (error) {
				clientError = error;
				void revealError();
				return;
			}
			step = 2;
			await scrollFormTop();
			return;
		}
		if (step === 2) {
			const error = playlistError();
			if (error) {
				clientError = error;
				void revealError();
				return;
			}
			step = 3;
			await scrollFormTop();
		}
	}

	function goBack() {
		clientError = '';
		step = Math.max(1, step - 1);
		void scrollFormTop();
	}

	function selectStep(next: number) {
		if (next >= step) return;
		clientError = '';
		step = next;
		void scrollFormTop();
	}

	$effect(() => {
		const message = page.form?.error?.trim();
		if (!message || message === lastServerError) return;
		lastServerError = message;
		void revealError();
	});

	function handleSubmit(event: SubmitEvent) {
		if (step < 3) {
			event.preventDefault();
			void goNext();
			return;
		}
		const error = validateBroadcastForm(
			{ scheduledStartAt, scheduledStartAtIso },
			resolvedPlaylist
		);
		if (error) {
			event.preventDefault();
			clientError = error;
			void revealError();
			return;
		}
		clientError = '';
	}

	export function requestNext() {
		if (step < 3) void goNext();
	}

	export function requestBack() {
		if (step > 1) goBack();
	}

	export function requestSubmit() {
		formEl?.requestSubmit();
	}

	const initialCoverUrl = untrack(() => editing?.coverUrl ?? '');
	$effect(() => {
		if (coverUrl !== initialCoverUrl || customCoverFile) dirty = true;
	});
</script>

<form
	bind:this={formEl}
	method="POST"
	enctype="multipart/form-data"
	action={formAction}
	onsubmit={handleSubmit}
	oninput={markDirty}
	onchange={markDirty}
	class="scroll-mt-24 space-y-6"
>
	{#if editing}
		<input type="hidden" name="id" value={editing.id} />
	{/if}
	<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
	<input type="hidden" name="items" value={serializedPlaylist} />

	{#if !hideSteps}
		<nav aria-label={strings.broadcasts.formStepsAria} class="overflow-x-auto">
			<ol class="flex min-w-max gap-2">
				{#each stepItems as item, index (item.number)}
					<li class="flex items-center gap-2">
						<button
							type="button"
							class="flex min-h-11 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition disabled:cursor-default {step ===
							item.number
								? 'border-transparent bg-primary text-primary-foreground'
								: step > item.number
									? 'border-border bg-card text-foreground'
									: 'border-border/60 text-muted-foreground'}"
							aria-current={step === item.number ? 'step' : undefined}
							disabled={item.number > step}
							onclick={() => selectStep(item.number)}
						>
							<span
								class="grid size-5 place-items-center rounded-full border border-current/30 text-[11px]"
							>
								{#if step > item.number}<Check class="size-3" />{:else}{item.number}{/if}
							</span>
							{item.label}
						</button>
						{#if index < stepItems.length - 1}
							<span class="text-muted-foreground" aria-hidden="true">→</span>
						{/if}
					</li>
				{/each}
			</ol>
		</nav>

		<p class="sr-only" aria-live="polite">
			{strings.broadcasts.formStepProgress(step, stepItems.length)}
		</p>
	{/if}

	<section hidden={step !== 2} class="space-y-5" aria-labelledby="broadcast-step-program">
		<div class="space-y-1">
			<h2
				id="broadcast-step-program"
				class={hideSteps ? 'sr-only' : 'text-xl font-bold tracking-tight'}
			>
				{strings.broadcasts.formStepProgram}
			</h2>
			<p class="text-sm text-muted-foreground">{strings.broadcasts.formProgramHint}</p>
		</div>
		<BroadcastPlaylistEditor
			{library}
			items={playlist}
			onChange={handlePlaylistChange}
			showHeading={false}
		/>
	</section>

	<section hidden={step !== 1} class="space-y-5" aria-labelledby="broadcast-step-details">
		<div class="space-y-1">
			<h2
				id="broadcast-step-details"
				class={hideSteps ? 'sr-only' : 'text-xl font-bold tracking-tight'}
			>
				{strings.broadcasts.formStepDetails}
			</h2>
			<p class="text-sm text-muted-foreground">{strings.broadcasts.formDetailsHint}</p>
		</div>
		<div class="grid gap-4 sm:grid-cols-2">
			<label class="space-y-1 sm:col-span-2">
				<Label class="text-xs">{strings.broadcasts.formTitleLabel}</Label>
				<Input
					bind:ref={titleInput}
					name="title"
					maxlength={255}
					required
					bind:value={title}
					placeholder={strings.broadcasts.formTitlePlaceholder}
				/>
			</label>
			<div class="space-y-1">
				<DateTimePicker
					name="scheduledStartAt"
					label={timeZoneLabel
						? strings.broadcasts.formStartWithTz(timeZoneLabel)
						: strings.broadcasts.formStartLocal}
					bind:value={scheduledStartAt}
					disallowPast
					onchange={() => {
						clientError = '';
						markDirty();
					}}
					required
				/>
			</div>
			<div class="space-y-1">
				<p class="text-xs font-medium">
					{strings.broadcasts.programTotalDuration(formatBroadcastDuration(totalDuration))}
				</p>
				<p class="text-xs text-muted-foreground">
					{resolvedPlaylist.length}
					{strings.broadcasts.programChapterForms[0]}
				</p>
			</div>
			<label class="space-y-1 sm:col-span-2">
				<Label class="text-xs">{strings.broadcasts.formDescLabel}</Label>
				<Textarea
					name="description"
					rows={4}
					maxlength={4000}
					bind:value={description}
					placeholder={strings.broadcasts.formDescPlaceholder}
				/>
			</label>
			<BroadcastCoverField
				{coverOptions}
				uploadsEnabled={coverUploadsEnabled}
				maxBytes={coverMaxBytes}
				{editingCoverUrl}
				bind:coverUrl
				bind:file={customCoverFile}
			/>
		</div>
		<BroadcastFormChecks
			chatEnabled={editing ? editing.chatEnabled : true}
			saveRecording={editing ? editing.saveRecording : true}
		/>
	</section>

	<section hidden={step !== 3} class="space-y-5" aria-labelledby="broadcast-step-review">
		<div class="space-y-1">
			<h2
				id="broadcast-step-review"
				class={hideSteps ? 'sr-only' : 'text-xl font-bold tracking-tight'}
			>
				{strings.broadcasts.formStepReview}
			</h2>
			<p class="text-sm text-muted-foreground">{strings.broadcasts.formReviewHint}</p>
		</div>
		<div class="grid gap-4 md:grid-cols-2">
			<div class="rounded-2xl border border-border/70 bg-muted/20 p-4">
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
			<div class="rounded-2xl border border-border/70 bg-muted/20 p-4">
				<h3 class="text-sm font-semibold">{strings.broadcasts.formStepDetails}</h3>
				<dl class="mt-2 space-y-1 text-xs text-muted-foreground">
					<div class="flex gap-2">
						<dt>{strings.broadcasts.formTitleLabel}:</dt>
						<dd class="text-foreground">{title}</dd>
					</div>
					<div class="flex gap-2">
						<dt>{strings.broadcasts.formStartLocal}:</dt>
						<dd class="text-foreground">{scheduledStartAt.replace('T', ', ')}</dd>
					</div>
				</dl>
			</div>
			<div class="rounded-2xl border border-border/70 bg-muted/20 p-4 md:col-span-2">
				<h3 class="text-sm font-semibold">{strings.broadcasts.formCoverLabel}</h3>
				{#if customCoverFile ? customCoverPreviewUrl : coverUrl}
					<div class="mt-3 flex items-center gap-3">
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
	</section>

	{#if clientError || page.form?.error}
		<p
			bind:this={errorEl}
			tabindex="-1"
			class="scroll-mt-24 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive outline-none"
			role="alert"
		>
			{clientError || page.form?.error}
		</p>
	{/if}

	{#if !hideFooter}
		<div class="border-t border-border/70 pt-4">
			<BroadcastFormFooter
				{step}
				editing={Boolean(editing)}
				onNext={requestNext}
				onBack={requestBack}
				onSubmit={requestSubmit}
			/>
		</div>
	{/if}

	<p class="text-[11px] text-muted-foreground">{strings.broadcasts.formLimitsHint}</p>
</form>
