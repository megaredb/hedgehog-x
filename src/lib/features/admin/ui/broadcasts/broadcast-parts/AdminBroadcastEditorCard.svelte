<script lang="ts">
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import ChapterPicker from '$lib/features/broadcasts/ui/ChapterPicker.svelte';
	import { Pencil } from '@lucide/svelte';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';
	import AdminBroadcastFormFields from './AdminBroadcastFormFields.svelte';
	import type { BroadcastListRow } from './admin-broadcasts';
	import { BROADCAST_SSR_TIME_ZONE, broadcastEditDraft, broadcastStartIso } from './broadcast-form';

	let {
		row,
		library,
		formError = '',
		dirty = $bindable(false),
		submitting = $bindable(false),
		onClose
	}: {
		row: BroadcastListRow;
		library: AdminBroadcastsPageData['library'];
		formError?: string;
		dirty?: boolean;
		submitting?: boolean;
		onClose: () => void;
	} = $props();

	const draft = untrack(() =>
		broadcastEditDraft(row, browser ? undefined : BROADCAST_SSR_TIME_ZONE)
	);
	let title = $state(draft.title);
	let chapterId = $state(draft.chapterId);
	let scheduledStartAt = $state(draft.scheduledStartAt);
	let coverUrl = $state(draft.coverUrl);
	let description = $state(draft.description);
	let saveRecording = $state(draft.saveRecording);
	let publishAfterEnd = $state(draft.publishAfterEnd);
	let chatEnabled = $state(draft.chatEnabled);
	let justSaved = $state(false);

	const scheduledStartAtIso = $derived(broadcastStartIso(scheduledStartAt, browser));
</script>

<Card id="broadcast-editor" class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<Pencil class="h-4 w-4" />
			{adminStrings.broadcastsEditTitle}
		</CardTitle>
		<CardDescription>{adminStrings.broadcastsEditorDesc}</CardDescription>
	</CardHeader>
	<CardContent>
		<form
			method="POST"
			action="?/saveBroadcast"
			enctype="multipart/form-data"
			use:enhance={() => {
				submitting = true;
				return async ({ update, result }) => {
					await preserveScroll(() => update({ reset: false }));
					submitting = false;
					if (result.type === 'success') {
						dirty = false;
						justSaved = true;
					}
				};
			}}
			use:dirtyForm={{
				enabled: true,
				onDirtyChange: (v) => {
					dirty = v;
					if (v) justSaved = false;
				}
			}}
			class="space-y-4"
		>
			{#if formError}<Alert variant="error">{formError}</Alert>{/if}
			<input type="hidden" name="id" value={row.id} />
			<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
			<input type="hidden" name="saveRecording" value={String(saveRecording)} />
			<input type="hidden" name="publishAfterEnd" value={String(publishAfterEnd)} />
			<input type="hidden" name="chatEnabled" value={String(chatEnabled)} />
			<AdminBroadcastFormFields
				bind:title
				bind:scheduledStartAt
				bind:coverUrl
				bind:description
				bind:saveRecording
				bind:publishAfterEnd
				bind:chatEnabled
				disallowPast={!row.startedAt}
				programLabel={adminStrings.broadcastsChapterLabel}
			>
				{#snippet program()}
					{#key row.id}
						<ChapterPicker
							books={library}
							selected={chapterId || null}
							selectedVersion="default"
							onSelect={(id) => (chapterId = id ?? '')}
						/>
					{/key}
				{/snippet}
			</AdminBroadcastFormFields>
			<AdminFormSaveBar {dirty} pending={submitting} {justSaved}>
				{#snippet extraActions()}
					<Button type="button" variant="outline" size="sm" onclick={onClose}>
						{strings.common.close}
					</Button>
				{/snippet}
			</AdminFormSaveBar>
		</form>
	</CardContent>
</Card>
