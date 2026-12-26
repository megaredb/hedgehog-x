<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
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
		};
	}

	let { broadcast }: Props = $props();

	let endForm = $state<HTMLFormElement | null>(null);
	let confirmEndOpen = $state(false);
	let endingBroadcast = $state(false);

	function confirmEndBroadcast() {
		if (endingBroadcast) return;
		endingBroadcast = true;
		confirmEndOpen = false;
		endForm?.requestSubmit();
	}
</script>

<div class="flex flex-wrap items-center justify-end gap-1.5 px-1">
	{#if !broadcast.startedAt && !broadcast.endedAt}
		<form method="POST" action="?/startBroadcast">
			<input type="hidden" name="id" value={broadcast.id} />
			<Button type="submit" size="sm" class="gap-1.5">
				<Play class="h-3.5 w-3.5" />
				{strings.broadcasts.startShortBtn}
			</Button>
		</form>
		<a
			href={resolve('/broadcasts') +
				'?create=1&edit=' +
				encodeURIComponent(broadcast.id) +
				'&step=details'}
			class="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
		>
			<Pencil class="h-3.5 w-3.5" />
			{strings.common.edit}
		</a>
	{:else if broadcast.startedAt && !broadcast.endedAt}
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
	bind:open={confirmEndOpen}
	title={strings.broadcasts.endBroadcastConfirmTitle}
	description={strings.broadcasts.endBroadcastConfirmDesc}
	confirmLabel={strings.broadcasts.endBroadcastConfirmLabel}
	destructive={true}
	confirming={endingBroadcast}
	onConfirm={confirmEndBroadcast}
	onCancel={() => (confirmEndOpen = false)}
/>
