<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Play } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';
	import ChapterPicker, { type PickerBook } from './ChapterPicker.svelte';
	import CoverDropzone from './CoverDropzone.svelte';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';
	import {
		formatLocalDateTimeInput,
		getLocalTimeZoneLabel,
		localDateTimeInputToIso,
		parseBroadcastStartDateTime
	} from '$lib/utils/time';
	import {
		MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS,
		validateBroadcastScheduledStart
	} from '$lib/broadcasts/domain';

	interface Editing {
		id: string;
		chapterId: string;
		title: string;
		description: string | null;
		coverUrl: string | null;
		scheduledStartAt: string;
		versionId: string;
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
			return;
		}
		clientError = '';
	}
</script>

{#if clientError || page.form?.error}
	<p
		class="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
		role="alert"
	>
		{clientError || page.form?.error}
	</p>
{/if}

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

	<div class="grid gap-4 sm:grid-cols-2">
		<div class="space-y-1 sm:col-span-2">
			<Label class="text-xs">{strings.broadcasts.formChapterGroupLabel}</Label>
			<ChapterPicker
				books={library}
				selected={editing?.chapterId ?? null}
				selectedVersion={editing?.versionId ?? 'default'}
			/>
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
				<CoverDropzone existingUrl={editing?.coverUrl ?? null} maxBytes={coverMaxBytes} />
				<p class="text-[11px] text-muted-foreground">
					{strings.broadcasts.formCoverCustomHint}
				</p>
			{:else}
				<select
					name="coverUrl"
					class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus:border-primary"
				>
					<option value="">{strings.broadcasts.formNoCoverOption}</option>
					{#each coverOptions as option (option.url)}
						<option value={option.url} selected={editing?.coverUrl === option.url}
							>{option.label}</option
						>
					{/each}
					{#if editing?.coverUrl && !coverOptions.some((option) => option.url === editing?.coverUrl)}
						<option value={editing.coverUrl} selected
							>{strings.broadcasts.formCurrentCoverOption}</option
						>
					{/if}
				</select>
				<p class="text-[11px] text-muted-foreground">
					{strings.broadcasts.formCoverDisabledHint}
				</p>
			{/if}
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
