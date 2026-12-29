<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { formatMoscowDateTime } from '$lib/shared/lib/utils';
	import { History } from '@lucide/svelte';
	import { eventLabel, eventMeta, type UserEvent } from './users-page';

	let { events }: { events: UserEvent[] } = $props();
</script>

<div>
	<h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
		<History class="h-4 w-4" />{adminStrings.usersHistoryTitle}
	</h3>
	{#if events.length === 0}
		<div class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
			{adminStrings.usersNoEvents}
		</div>
	{:else}
		<div class="max-h-64 space-y-1 overflow-y-auto overscroll-contain rounded-lg border p-2">
			{#each events as event (event.id)}
				<div
					class="flex items-start justify-between gap-3 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
				>
					<div class="min-w-0">
						<p class="font-medium">{eventLabel(event)}</p>
						<p class="truncate text-[10px] text-muted-foreground">{eventMeta(event)}</p>
					</div>
					<time
						class="shrink-0 text-[10px] text-muted-foreground"
						datetime={String(event.createdAt)}>{formatMoscowDateTime(event.createdAt)}</time
					>
				</div>
			{/each}
		</div>
	{/if}
</div>
