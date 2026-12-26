<script lang="ts">
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Card } from '$lib/shared/ui/card';
	import { BroadcastPlaylistEditor } from '$lib/widgets/broadcast-playlist-editor';
	import {
		buildInitialBroadcastPlaylist,
		resolveBroadcastPlaylist,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import { formatBroadcastDuration, pluralRu } from '$lib/shared/lib/utils';
	import type { PickerBook } from '$lib/shared/types';
	import AdminBroadcastFormFields from './AdminBroadcastFormFields.svelte';
	import {
		BROADCAST_SSR_TIME_ZONE,
		broadcastStartIso,
		defaultBroadcastStartInput
	} from './broadcast-form';
	import { serializeBroadcastPlaylist } from '$lib/entities/broadcast';

	let { library, formError = '' }: { library: PickerBook[]; formError?: string } = $props();

	const ADMIN_DRAFT_KEY = 'admin-broadcast-create-draft-v1';
	function stepFromUrl(): 'details' | 'program' | 'review' {
		const value = page.url.searchParams.get('step');
		return value === 'program' || value === 'review' ? value : 'details';
	}

	let step = $state<'details' | 'program' | 'review'>(stepFromUrl());
	let draftLoaded = false;
	let title = $state('');
	let description = $state('');
	let coverUrl = $state('');
	let scheduledStartAt = $state(
		defaultBroadcastStartInput(Date.now(), browser ? undefined : BROADCAST_SSR_TIME_ZONE)
	);
	let saveRecording = $state(true);
	let publishAfterEnd = $state(true);
	let chatEnabled = $state(true);
	let items = $state<BroadcastPlaylistRow[]>(buildInitialBroadcastPlaylist(null));
	let submitting = $state(false);

	const steps = [
		{ id: 'details', label: 'Оформление' },
		{ id: 'program', label: 'Программа' },
		{ id: 'review', label: 'Проверка' }
	] as const;
	const scheduledStartAtIso = $derived(broadcastStartIso(scheduledStartAt, browser));
	const startDisplay = $derived.by(() => {
		const date = new Date(scheduledStartAt);
		if (Number.isNaN(date.getTime())) return scheduledStartAt;
		return new Intl.DateTimeFormat('ru-RU', {
			day: 'numeric',
			month: 'long',
			hour: '2-digit',
			minute: '2-digit'
		})
			.format(date)
			.replace(' в ', ', ');
	});
	const resolved = $derived(resolveBroadcastPlaylist(library, items));
	const totalDuration = $derived(resolved.reduce((sum, row) => sum + row.durationSeconds, 0));
	const canReview = $derived(Boolean(title.trim() && resolved.length > 0));

	$effect(() => {
		if (!browser || draftLoaded) return;
		draftLoaded = true;
		try {
			const raw = sessionStorage.getItem(ADMIN_DRAFT_KEY);
			const draft = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
			if (!draft) return;
			if (typeof draft.title === 'string') title = draft.title.slice(0, 255);
			if (typeof draft.description === 'string') description = draft.description.slice(0, 4000);
			if (typeof draft.coverUrl === 'string') coverUrl = draft.coverUrl;
			if (typeof draft.scheduledStartAt === 'string') scheduledStartAt = draft.scheduledStartAt;
			if (typeof draft.saveRecording === 'boolean') saveRecording = draft.saveRecording;
			if (typeof draft.publishAfterEnd === 'boolean') publishAfterEnd = draft.publishAfterEnd;
			if (typeof draft.chatEnabled === 'boolean') chatEnabled = draft.chatEnabled;
			if (Array.isArray(draft.items)) items = draft.items as BroadcastPlaylistRow[];
		} catch {
			// A corrupt draft must not block the creation form.
		}
	});

	$effect(() => {
		if (!browser || !draftLoaded) return;
		try {
			sessionStorage.setItem(
				ADMIN_DRAFT_KEY,
				JSON.stringify({
					title,
					description,
					coverUrl,
					scheduledStartAt,
					saveRecording,
					publishAfterEnd,
					chatEnabled,
					items
				})
			);
		} catch {
			// ignore unavailable storage
		}
	});

	function clearAdminDraft() {
		try {
			sessionStorage.removeItem(ADMIN_DRAFT_KEY);
		} catch {
			// ignore
		}
	}

	function chooseStep(next: 'details' | 'program' | 'review') {
		if (next === 'review' && !canReview) return;
		step = next;
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('step', next);
		window.history.replaceState(window.history.state, '', url);
	}
</script>

<form
	method="POST"
	action="?/createBroadcast"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			if (result.type === 'success' || result.type === 'redirect') clearAdminDraft();
			await update({ reset: false });
			submitting = false;
		};
	}}
	class="space-y-5"
>
	{#if formError}<Alert variant="error">{formError}</Alert>{/if}
	<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
	<input type="hidden" name="saveRecording" value={String(saveRecording)} />
	<input type="hidden" name="publishAfterEnd" value={String(publishAfterEnd)} />
	<input type="hidden" name="chatEnabled" value={String(chatEnabled)} />
	<input type="hidden" name="items" value={serializeBroadcastPlaylist(items)} />

	<ol class="flex items-stretch gap-1.5 rounded-2xl p-1.5" aria-label="Этапы создания трансляции">
		{#each steps as item (item.id)}
			{@const active = step === item.id}
			<li class="min-w-0 flex-1">
				<button
					type="button"
					aria-current={active ? 'step' : undefined}
					disabled={item.id === 'review' && !canReview}
					class="flex w-full items-center justify-center rounded-full border px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition {active
						? 'border-transparent bg-primary text-primary-foreground'
						: 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'} disabled:cursor-not-allowed disabled:opacity-50"
					onclick={() => chooseStep(item.id)}
				>
					{item.label}
				</button>
			</li>
		{/each}
	</ol>

	<div class="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_286px]">
		<Card class="min-w-0 gap-0 rounded-[28px] p-4 md:p-8">
			<div class={step === 'details' ? '' : 'hidden'}>
				<h2 class="mb-4 text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em]">
					Оформление
				</h2>
				<AdminBroadcastFormFields
					bind:title
					bind:scheduledStartAt
					bind:coverUrl
					bind:description
					bind:saveRecording
					bind:publishAfterEnd
					bind:chatEnabled
					descriptionRows={3}
				/>
			</div>
			<div class={step === 'program' ? 'space-y-4' : 'hidden'}>
				<h2 class="text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em]">
					{adminStrings.broadcastsProgramLabel}
				</h2>
				<BroadcastPlaylistEditor {library} {items} onChange={(next) => (items = next)} />
			</div>
			{#if step === 'review'}
				<h2 class="mb-4 text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em]">
					Проверка
				</h2>
				<dl class="space-y-2 text-sm">
					<div class="flex justify-between gap-3 border-b border-border pb-2">
						<dt class="text-muted-foreground">Название</dt>
						<dd class="text-right">{title || '—'}</dd>
					</div>
					<div class="flex justify-between gap-3 border-b border-border pb-2">
						<dt class="text-muted-foreground">Начало</dt>
						<dd class="text-right">{startDisplay}</dd>
					</div>
					<div class="flex justify-between gap-3 border-b border-border pb-2">
						<dt class="text-muted-foreground">Программа</dt>
						<dd class="text-right">
							{resolved.length}
							{pluralRu(resolved.length, ...strings.broadcasts.programChapterForms)} · {formatBroadcastDuration(
								totalDuration
							)}
						</dd>
					</div>
				</dl>
			{/if}
		</Card>

		<aside class="flex min-w-0 flex-col gap-4">
			<Card class="gap-0 rounded-3xl p-5">
				<h2 class="text-2xl leading-tight font-bold">
					{title.trim() || adminStrings.broadcastsNewBtn}
				</h2>
				<dl class="mt-4 space-y-0 text-xs">
					<div class="flex items-start justify-between gap-3 border-t border-border py-2">
						<dt class="text-muted-foreground">Программа</dt>
						<dd class="text-right">
							{resolved.length}
							{pluralRu(resolved.length, ...strings.broadcasts.programChapterForms)} · {totalDuration >
							0
								? formatBroadcastDuration(totalDuration)
								: '0 сек'}
						</dd>
					</div>
					<div class="flex items-start justify-between gap-3 border-t border-border py-2">
						<dt class="text-muted-foreground">Начало</dt>
						<dd class="text-right">{scheduledStartAt.replace('T', ', ')}</dd>
					</div>
				</dl>
			</Card>
			<div class="flex flex-col gap-2">
				<Button
					href={resolve('/admin/broadcasts')}
					variant="outline"
					class="w-full justify-center"
					onclick={clearAdminDraft}
				>
					{strings.common.cancel}
				</Button>
				<Button type="submit" disabled={submitting || !canReview} class="w-full justify-center">
					{adminStrings.broadcastsCreateBtn}
				</Button>
			</div>
		</aside>
	</div>
</form>
