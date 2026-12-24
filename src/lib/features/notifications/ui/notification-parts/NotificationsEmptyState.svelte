<script lang="ts">
	import { resolve } from '$app/paths';
	import { Bell, BookOpen } from '@lucide/svelte';
	import type { ImportantNotificationKind, NotificationCategory } from '$lib/entities/notification';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { notificationEmptyCopy } from '$lib/features/notifications/model/empty-state';

	let {
		category,
		importantKind,
		isReadFilter,
		onShowUnread
	}: {
		category: NotificationCategory | null;
		importantKind: ImportantNotificationKind | null;
		isReadFilter: boolean;
		onShowUnread: () => void;
	} = $props();

	const emptyCopy = $derived(notificationEmptyCopy(category, isReadFilter, importantKind));
</script>

<div
	class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center"
>
	<div
		class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
	>
		<Bell class="h-8 w-8" />
	</div>
	<h2 class="text-lg font-semibold">{emptyCopy.title}</h2>
	<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
		{emptyCopy.description}
	</p>
	{#if isReadFilter}
		<Button class="mt-6 gap-2" onclick={onShowUnread}>
			<Bell class="h-4 w-4" />
			{strings.notifications.newFilter}
		</Button>
	{:else}
		<Button href={resolve('/books')} class="mt-6 gap-2">
			<BookOpen class="h-4 w-4" />
			{strings.nav.catalog}
		</Button>
	{/if}
</div>
