<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Pencil, Play, Square, Trash2 } from '@lucide/svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		broadcast: {
			id: string;
			startedAt: Date | string | null;
			endedAt: Date | string | null;
			cancelledAt?: Date | string | null;
		};
	}

	let { broadcast }: Props = $props();

	let startForm = $state<HTMLFormElement | null>(null);
	let confirmStartOpen = $state(false);
	let endForm = $state<HTMLFormElement | null>(null);
	let confirmEndOpen = $state(false);
	let endingBroadcast = $state(false);
	let cancelForm = $state<HTMLFormElement | null>(null);
	let confirmCancelOpen = $state(false);
	let cancellingBroadcast = $state(false);

	function confirmCancelBroadcast() {
		if (cancellingBroadcast) return;
		cancellingBroadcast = true;
		confirmCancelOpen = false;
		cancelForm?.requestSubmit();
	}

	function confirmEndBroadcast() {
		if (endingBroadcast) return;
		endingBroadcast = true;
		confirmEndOpen = false;
		endForm?.requestSubmit();
	}
</script>

<div class="flex flex-wrap items-center justify-end gap-1.5 px-1">
	{#if broadcast.cancelledAt}
		<span class="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
			{strings.broadcasts.cancelledBroadcastBadge}
		</span>
	{/if}
	{#if !broadcast.startedAt && !broadcast.endedAt && !broadcast.cancelledAt}
		<form bind:this={startForm} method="POST" action="?/startBroadcast">
			<input type="hidden" name="id" value={broadcast.id} />
			<Button type="button" size="sm" class="gap-1.5" onclick={() => (confirmStartOpen = true)}>
				<Play class="h-3.5 w-3.5" />
				{strings.broadcasts.startShortBtn}
			</Button>
		</form>
	{/if}
	{#if broadcast.startedAt && !broadcast.endedAt}
		<form bind:this={endForm} method="POST" action="?/endBroadcast">
			<input type="hidden" name="id" value={broadcast.id} />
			<Button
				type="button"
				size="sm"
				variant="destructive"
				class="gap-1.5"
				onclick={() => (confirmEndOpen = true)}
			>
				<Square class="h-3.5 w-3.5" />
				{strings.broadcasts.endBroadcastShort}
			</Button>
		</form>
	{/if}
	{#if !broadcast.startedAt && !broadcast.endedAt && !broadcast.cancelledAt}
		<form bind:this={cancelForm} method="POST" action="?/cancelBroadcast" use:enhance>
			<input type="hidden" name="id" value={broadcast.id} />
			<Button type="button" size="sm" variant="outline" onclick={() => (confirmCancelOpen = true)}>
				{strings.broadcasts.cancelBroadcastBtn}
			</Button>
		</form>
	{/if}
	<a
		href={resolve('/broadcasts') + '?edit=' + encodeURIComponent(broadcast.id)}
		class="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
	>
		<Pencil class="h-3.5 w-3.5" />
		{strings.common.edit}
	</a>

	<form method="POST" action="?/deleteBroadcast">
		<input type="hidden" name="id" value={broadcast.id} />
		<Button
			type="submit"
			size="icon"
			variant="ghost"
			class="h-8 w-8 text-muted-foreground hover:text-destructive"
			aria-label={strings.broadcasts.deleteBroadcastAria}
		>
			<Trash2 class="h-4 w-4" />
		</Button>
	</form>
</div>

<ConfirmModal
	bind:open={confirmStartOpen}
	title="Начать трансляцию?"
	description="После начала трансляция станет доступна зрителям."
	confirmLabel={strings.broadcasts.startShortBtn}
	onConfirm={() => {
		confirmStartOpen = false;
		startForm?.requestSubmit();
	}}
	onCancel={() => (confirmStartOpen = false)}
/>

<ConfirmModal
	bind:open={confirmCancelOpen}
	title={strings.broadcasts.cancelBroadcastConfirmTitle}
	description={strings.broadcasts.cancelBroadcastConfirmDesc}
	confirmLabel={strings.broadcasts.cancelBroadcastConfirmLabel}
	confirming={cancellingBroadcast}
	onConfirm={confirmCancelBroadcast}
	onCancel={() => (confirmCancelOpen = false)}
/>

<ConfirmModal
	bind:open={confirmEndOpen}
	title={strings.broadcasts.endBroadcastConfirmTitle}
	description={strings.broadcasts.endBroadcastConfirmDesc}
	confirmLabel={strings.broadcasts.endBroadcastConfirmLabel}
	destructive={true}
	confirming={endingBroadcast}
	onConfirm={confirmEndBroadcast}
	onCancel={() => (confirmEndOpen = false)}
/>
