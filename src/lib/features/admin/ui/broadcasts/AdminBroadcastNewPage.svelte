<script lang="ts">
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { adminTitle } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { ArrowLeft, Radio, Send } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import BroadcastPlaylistEditor from '$lib/features/broadcasts/ui/BroadcastPlaylistEditor.svelte';
	import {
		buildInitialBroadcastPlaylist,
		serializeBroadcastPlaylist,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import {
		formatLocalDateTimeInput,
		getLocalTimeZoneLabel,
		localDateTimeInputToIso
	} from '$lib/shared/lib/utils';
	import type { AdminBroadcastsNewPageData } from '$lib/server/admin-broadcasts-new-page';

	let { data }: { data: AdminBroadcastsNewPageData } = $props();

	let title = $state('');
	let description = $state('');
	let coverUrl = $state('');
	let scheduledStartAt = $state('');
	let saveRecording = $state(true);
	let publishAfterEnd = $state(true);
	let chatEnabled = $state(true);
	let items = $state<BroadcastPlaylistRow[]>(buildInitialBroadcastPlaylist(null));
	let submitting = $state(false);

	const scheduledStartAtIso = $derived(browser ? localDateTimeInputToIso(scheduledStartAt) : '');
	const timeZoneLabel = $derived(browser ? getLocalTimeZoneLabel(scheduledStartAt) : '');
	const formError = $derived.by(() => {
		const form = page.form;
		if (!form || typeof form !== 'object' || !('error' in form)) return '';
		return typeof form.error === 'string' ? form.error : '';
	});

	function toLocalInput(date: Date): string {
		return formatLocalDateTimeInput(date, browser ? undefined : 'Europe/Moscow');
	}

	function defaultStart(): string {
		return toLocalInput(new Date(Date.now() + 60 * 60 * 1000));
	}

	scheduledStartAt = defaultStart();
</script>

<svelte:head><title>{adminTitle(adminStrings.broadcastsNewBtn)}</title></svelte:head>

<div class="space-y-6">
	<a
		href={resolve('/admin/broadcasts')}
		class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
	>
		<ArrowLeft class="h-3.5 w-3.5" />
		{adminStrings.broadcastsBackToList}
	</a>

	<header class="space-y-2">
		<div class="flex items-center gap-2">
			<Radio class="h-5 w-5 text-primary" />
			<h1 class="text-2xl font-bold tracking-tight">{adminStrings.broadcastsNewBtn}</h1>
		</div>
		<p class="max-w-2xl text-sm text-muted-foreground">{adminStrings.broadcastsNewPageDesc}</p>
	</header>

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="text-base">{adminStrings.broadcastsNewBtn}</CardTitle>
			<CardDescription>{adminStrings.broadcastsEditorDesc}</CardDescription>
		</CardHeader>
		<CardContent>
			<form
				method="POST"
				action="?/createBroadcast"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update({ reset: false });
						submitting = false;
					};
				}}
				class="space-y-4"
			>
				{#if formError}
					<p
						class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
						role="alert"
					>
						{formError}
					</p>
				{/if}
				<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
				<input type="hidden" name="saveRecording" value={String(saveRecording)} />
				<input type="hidden" name="publishAfterEnd" value={String(publishAfterEnd)} />
				<input type="hidden" name="chatEnabled" value={String(chatEnabled)} />
				<input type="hidden" name="items" value={serializeBroadcastPlaylist(items)} />

				<div class="grid gap-3 md:grid-cols-2">
					<div class="space-y-1.5">
						<Label for="broadcast-title">{adminStrings.broadcastsTitleLabel}</Label>
						<Input id="broadcast-title" name="title" bind:value={title} maxlength={255} required />
					</div>
					<div class="space-y-1.5">
						<DateTimePicker
							name="scheduledStartAt"
							label={timeZoneLabel
								? `${adminStrings.broadcastsStartLabel} (${timeZoneLabel})`
								: adminStrings.broadcastsStartLabel}
							bind:value={scheduledStartAt}
							required
						/>
					</div>
				</div>

				<div class="space-y-1.5">
					<Label>{adminStrings.broadcastsProgramLabel}</Label>
					<BroadcastPlaylistEditor
						library={data.library}
						{items}
						onChange={(next) => (items = next)}
					/>
				</div>

				<div class="space-y-1.5">
					<ImageField
						urlField="coverUrl"
						bind:value={coverUrl}
						label={adminStrings.broadcastsCoverLabel}
						hint={adminStrings.broadcastsCoverHint}
						aspect="wide"
					/>
				</div>

				<div class="space-y-1.5">
					<Label for="broadcast-description">{adminStrings.broadcastsDescLabel}</Label>
					<Textarea
						id="broadcast-description"
						name="description"
						bind:value={description}
						rows={3}
						maxlength={4000}
					/>
				</div>

				<div class="grid gap-2 rounded-xl border bg-muted/20 p-4 sm:grid-cols-3">
					<label class="flex items-center gap-2 text-xs">
						<span>{adminStrings.broadcastsSaveRecording}</span>
						<Switch bind:checked={saveRecording} />
					</label>
					<label class="flex items-center gap-2 text-xs">
						<span>{adminStrings.broadcastsPublishAfterEnd}</span>
						<Switch bind:checked={publishAfterEnd} disabled={!saveRecording} />
					</label>
					<label class="flex items-center gap-2 text-xs">
						<span>{adminStrings.broadcastsChatEnabled}</span>
						<Switch bind:checked={chatEnabled} />
					</label>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<Button type="submit" size="sm" disabled={submitting} class="gap-1.5">
						<Send class="h-4 w-4" />
						{adminStrings.broadcastsCreateBtn}
					</Button>
					<Button href={resolve('/admin/broadcasts')} variant="outline" size="sm">
						{strings.common.cancel}
					</Button>
				</div>
			</form>
		</CardContent>
	</Card>
</div>
