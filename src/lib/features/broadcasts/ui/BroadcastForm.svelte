<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { Play } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import BroadcastPlaylistEditor from '$lib/features/broadcasts/ui/BroadcastPlaylistEditor.svelte';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import {
		buildInitialBroadcastPlaylist,
		resolveBroadcastPlaylist,
		serializeBroadcastPlaylist,
		type BroadcastPlaylistEditingItem,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import CoverDropzone from '$lib/features/broadcasts/ui/CoverDropzone.svelte';
	import CoverGallery from '$lib/features/broadcasts/ui/CoverGallery.svelte';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import {
		formatLocalDateTimeInput,
		getLocalTimeZoneLabel,
		localDateTimeInputToIso,
		parseBroadcastStartDateTime
	} from '$lib/shared/lib/utils';
	import {
		MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS,
		validateBroadcastScheduledStart
	} from '$lib/entities/broadcast';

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
	}

	let {
		library,
		editing,
		coverOptions = [],
		coverUploadsEnabled = true,
		coverMaxBytes = 15 * 1024 * 1024
	}: Props = $props();

	function localInput(value: Date | string): string {
		return formatLocalDateTimeInput(value, browser ? undefined : 'Europe/Moscow');
	}

	const defaultStart = localInput(new Date(Date.now() + 15 * 60 * 1000));
	let scheduledStartAt = $state(
		untrack(() => (editing ? localInput(editing.scheduledStartAt) : defaultStart))
	);
	const scheduledStartAtIso = $derived(browser ? localDateTimeInputToIso(scheduledStartAt) : '');
	const timeZoneLabel = $derived(browser ? getLocalTimeZoneLabel(scheduledStartAt) : '');
	let clientError = $state('');
	let errorEl: HTMLParagraphElement | null = $state(null);
	let lastServerError = '';
	let playlist = $state<BroadcastPlaylistRow[]>(
		untrack(() => buildInitialBroadcastPlaylist(editing))
	);
	const serializedPlaylist = $derived(serializeBroadcastPlaylist(playlist));
	const resolvedPlaylist = $derived(resolveBroadcastPlaylist(library, playlist));
	let customCoverFile = $state<File | null>(null);
	let coverUrl = $state(untrack(() => editing?.coverUrl ?? ''));
	const editingCoverUrl = untrack(() => editing?.coverUrl ?? '');
	const CUSTOM_COVER_VALUE = '__custom_cover_upload__';
	const galleryValue = $derived(customCoverFile ? CUSTOM_COVER_VALUE : coverUrl);
	const galleryOptions = $derived.by(() => {
		const options = coverOptions.map((option) => ({ ...option }));
		if (editingCoverUrl && !options.some((option) => option.url === editingCoverUrl)) {
			options.unshift({
				url: editingCoverUrl,
				label: strings.broadcasts.formCurrentCoverOption
			});
		}
		return options;
	});

	function selectGalleryCover(url: string) {
		coverUrl = url;
		// Dropping the staged file makes the server use the gallery cover instead.
		customCoverFile = null;
	}

	function handlePlaylistChange(next: BroadcastPlaylistRow[]) {
		playlist = next;
		clientError = '';
	}

	async function revealError() {
		await tick();
		errorEl?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		errorEl?.focus({ preventScroll: true });
	}

	$effect(() => {
		const message = page.form?.error?.trim();
		if (!message || message === lastServerError) return;
		lastServerError = message;
		void revealError();
	});

	function handleSubmit(event: SubmitEvent) {
		const parsed = scheduledStartAtIso
			? new Date(scheduledStartAtIso)
			: parseBroadcastStartDateTime(scheduledStartAt, scheduledStartAtIso);
		const scheduleError = validateBroadcastScheduledStart(parsed, {
			maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
		});
		if (scheduleError) {
			event.preventDefault();
			clientError = scheduleError;
			void revealError();
			return;
		}
		if (resolvedPlaylist.length === 0) {
			event.preventDefault();
			clientError = strings.broadcasts.programEmptyError;
			void revealError();
			return;
		}
		if (resolvedPlaylist.some((row) => !row.available)) {
			event.preventDefault();
			clientError = strings.broadcasts.programUnavailableError;
			void revealError();
			return;
		}
		clientError = '';
	}
</script>

<form
	method="POST"
	enctype="multipart/form-data"
	action={editing ? '?/updateBroadcast' : '?/createBroadcast'}
	onsubmit={handleSubmit}
	class="space-y-5"
>
	{#if editing}
		<input type="hidden" name="id" value={editing.id} />
	{/if}
	<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
	<input type="hidden" name="items" value={serializedPlaylist} />

	<div class="grid gap-4 sm:grid-cols-2">
		<div class="sm:col-span-2">
			<BroadcastPlaylistEditor {library} items={playlist} onChange={handlePlaylistChange} />
		</div>

		<label class="space-y-1">
			<Label class="text-xs">{strings.broadcasts.formTitleLabel}</Label>
			<Input
				name="title"
				maxlength={255}
				required
				value={editing?.title ?? ''}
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
				onchange={() => (clientError = '')}
				required
			/>
		</div>

		<label class="space-y-1 sm:col-span-2">
			<Label class="text-xs">{strings.broadcasts.formDescLabel}</Label>
			<Textarea
				name="description"
				rows={4}
				maxlength={4000}
				value={editing?.description ?? ''}
				placeholder={strings.broadcasts.formDescPlaceholder}
			/>
		</label>

		<div class="space-y-1 sm:col-span-2">
			<Label class="text-xs">{strings.broadcasts.formCoverLabel}</Label>
			{#if coverUploadsEnabled}
				<div class="space-y-1.5">
					<p class="text-[11px] font-semibold text-muted-foreground">
						{strings.broadcasts.formCoverUploadLabel}
					</p>
					<CoverDropzone
						existingUrl={editing && coverUrl === editing.coverUrl ? editing.coverUrl : null}
						maxBytes={coverMaxBytes}
						bind:file={customCoverFile}
					/>
					<p class="text-[11px] text-muted-foreground">
						{strings.broadcasts.formCoverCustomHint}
					</p>
				</div>
				<div class="space-y-1">
					<CoverGallery
						options={galleryOptions}
						value={galleryValue}
						onSelect={selectGalleryCover}
					/>
					<p class="text-[11px] text-muted-foreground">
						{strings.broadcasts.formCoverGalleryHintCustom}
					</p>
				</div>
			{:else}
				<CoverGallery options={galleryOptions} value={coverUrl} onSelect={selectGalleryCover} />
				<p class="text-[11px] text-muted-foreground">
					{strings.broadcasts.formCoverGalleryHintOnly}
				</p>
				<p class="text-[11px] text-muted-foreground">
					{strings.broadcasts.formCoverDisabledHint}
				</p>
			{/if}
			<input type="hidden" name="coverUrl" value={coverUrl} />
			<input type="hidden" name="removeCover" value={coverUrl ? 'false' : 'true'} />
		</div>
	</div>

	<div class="flex flex-wrap gap-4 text-sm">
		<label class="flex items-center gap-2">
			<input
				type="checkbox"
				name="chatEnabled"
				value="true"
				checked={editing ? editing.chatEnabled : true}
				class="h-4 w-4 accent-primary"
			/>
			{strings.broadcasts.formChatEnabled}
		</label>
		<label class="flex items-center gap-2">
			<input
				type="checkbox"
				name="keepRecording"
				value="true"
				checked={editing ? editing.saveRecording : true}
				class="h-4 w-4 accent-primary"
			/>
			{strings.broadcasts.formSaveRecording}
		</label>
	</div>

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

	<div class="flex flex-wrap items-center gap-3">
		<Button type="submit" class="gap-1.5">
			<Play class="h-4 w-4" />
			{editing ? strings.broadcasts.formSaveChanges : strings.broadcasts.createTitle}
		</Button>
		<p class="text-[11px] text-muted-foreground">
			{strings.broadcasts.formLimitsHint}
		</p>
	</div>
</form>
