<script lang="ts">
	import type { Snippet } from 'svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import AdminBroadcastCoverField from './AdminBroadcastCoverField.svelte';
	import AdminBroadcastScheduleField from './AdminBroadcastScheduleField.svelte';
	import AdminBroadcastSwitchesField from './AdminBroadcastSwitchesField.svelte';

	let {
		title = $bindable(''),
		scheduledStartAt = $bindable(''),
		coverUrl = $bindable(''),
		description = $bindable(''),
		saveRecording = $bindable(true),
		publishAfterEnd = $bindable(true),
		chatEnabled = $bindable(true),
		disallowPast = false,
		descriptionRows = 2,
		programLabel = '',
		program
	}: {
		title?: string;
		scheduledStartAt?: string;
		coverUrl?: string;
		description?: string;
		saveRecording?: boolean;
		publishAfterEnd?: boolean;
		chatEnabled?: boolean;
		disallowPast?: boolean;
		descriptionRows?: number;
		programLabel?: string;
		program?: Snippet;
	} = $props();
</script>

<div class="grid gap-3 md:grid-cols-2">
	<div class="space-y-1.5">
		<Label for="broadcast-title">{adminStrings.broadcastsTitleLabel}</Label>
		<Input id="broadcast-title" name="title" bind:value={title} maxlength={255} required />
	</div>
	<div class="space-y-1.5">
		<AdminBroadcastScheduleField bind:value={scheduledStartAt} {disallowPast} />
	</div>
	{#if program}
		<div class="space-y-1.5 md:col-span-2">
			<Label>{programLabel}</Label>
			{@render program()}
		</div>
	{/if}
	<div class="space-y-1.5 md:col-span-2">
		<AdminBroadcastCoverField bind:value={coverUrl} />
	</div>
	<div class="space-y-1.5">
		<Label for="broadcast-description">{adminStrings.broadcastsDescLabel}</Label>
		<Textarea
			id="broadcast-description"
			name="description"
			bind:value={description}
			rows={descriptionRows}
			maxlength={4000}
		/>
	</div>
</div>

<AdminBroadcastSwitchesField bind:saveRecording bind:publishAfterEnd bind:chatEnabled />
