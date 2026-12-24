<script lang="ts">
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Send } from '@lucide/svelte';
	import BroadcastPlaylistEditor from '$lib/features/broadcasts/ui/BroadcastPlaylistEditor.svelte';
	import {
		buildInitialBroadcastPlaylist,
		serializeBroadcastPlaylist,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import type { PickerBook } from '$lib/shared/types';
	import AdminBroadcastFormFields from './AdminBroadcastFormFields.svelte';
	import BroadcastFormError from './BroadcastFormError.svelte';
	import {
		BROADCAST_SSR_TIME_ZONE,
		broadcastStartIso,
		defaultBroadcastStartInput
	} from './broadcast-form';

	let { library, formError = '' }: { library: PickerBook[]; formError?: string } = $props();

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

	const scheduledStartAtIso = $derived(broadcastStartIso(scheduledStartAt, browser));
</script>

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
			<BroadcastFormError message={formError} />
			<input type="hidden" name="scheduledStartAtIso" value={scheduledStartAtIso} />
			<input type="hidden" name="saveRecording" value={String(saveRecording)} />
			<input type="hidden" name="publishAfterEnd" value={String(publishAfterEnd)} />
			<input type="hidden" name="chatEnabled" value={String(chatEnabled)} />
			<input type="hidden" name="items" value={serializeBroadcastPlaylist(items)} />
			<AdminBroadcastFormFields
				bind:title
				bind:scheduledStartAt
				bind:coverUrl
				bind:description
				bind:saveRecording
				bind:publishAfterEnd
				bind:chatEnabled
				descriptionRows={3}
				programLabel={adminStrings.broadcastsProgramLabel}
			>
				{#snippet program()}
					<BroadcastPlaylistEditor {library} {items} onChange={(next) => (items = next)} />
				{/snippet}
			</AdminBroadcastFormFields>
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
