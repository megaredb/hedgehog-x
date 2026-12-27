<script lang="ts">
	import { enhance } from '$app/forms';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { Play, Send, Square, Trash2 } from '@lucide/svelte';
	import { canPublishBroadcast, type BroadcastListRow } from './admin-broadcasts';

	let { row, onDelete }: { row: BroadcastListRow; onDelete: () => void } = $props();
	let startForm = $state<HTMLFormElement | null>(null);
	let confirmStartOpen = $state(false);
</script>

<div class="flex flex-wrap gap-1.5 pt-1">
	{#if row.kind === 'scheduled' && !row.cancelledAt}
		<form bind:this={startForm} method="POST" action="?/startBroadcast" use:enhance>
			<input type="hidden" name="id" value={row.id} />
			<Button
				type="button"
				size="sm"
				variant="secondary"
				class="h-7 gap-1 px-2 text-[11px]"
				onclick={() => (confirmStartOpen = true)}
			>
				<Play class="h-3 w-3" />
				{adminStrings.broadcastsStartBtn}
			</Button>
		</form>
	{/if}
	{#if row.kind === 'scheduled' && !row.cancelledAt}
		<form method="POST" action="?/cancelBroadcast" use:enhance>
			<input type="hidden" name="id" value={row.id} />
			<Button type="submit" size="sm" variant="outline" class="h-7 gap-1 px-2 text-[11px]">
				{strings.broadcasts.cancelBroadcastBtn}
			</Button>
		</form>
	{/if}
	{#if row.kind === 'live'}
		<form method="POST" action="?/endBroadcast" use:enhance>
			<input type="hidden" name="id" value={row.id} />
			<Button type="submit" size="sm" variant="outline" class="h-7 gap-1 px-2 text-[11px]">
				<Square class="h-3 w-3" />
				{adminStrings.broadcastsEndBtn}
			</Button>
		</form>
	{/if}
	{#if canPublishBroadcast(row)}
		<form method="POST" action="?/publishBroadcast" use:enhance>
			<input type="hidden" name="id" value={row.id} />
			<Button type="submit" size="sm" class="h-7 gap-1 px-2 text-[11px]">
				<Send class="h-3 w-3" />
				{adminStrings.broadcastsPublishBtn}
			</Button>
		</form>
	{/if}
	<Button
		type="button"
		variant="ghost"
		size="sm"
		class="h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-destructive"
		onclick={onDelete}
	>
		<Trash2 class="h-3 w-3" />
		{strings.common.delete}
	</Button>
</div>

<ConfirmModal
	bind:open={confirmStartOpen}
	title="Начать трансляцию?"
	description="После начала трансляция станет доступна зрителям."
	confirmLabel={adminStrings.broadcastsStartBtn}
	onConfirm={() => {
		confirmStartOpen = false;
		startForm?.requestSubmit();
	}}
	onCancel={() => (confirmStartOpen = false)}
/>
