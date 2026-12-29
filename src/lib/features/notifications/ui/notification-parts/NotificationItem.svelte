<script lang="ts">
	import { resolve } from '$app/paths';
	import { notificationKindLabel } from '$lib/entities/notification';
	import type { UserNotification } from '$lib/shared/types';
	import { strings } from '$lib/shared/constants';
	import NotificationThumb from './NotificationThumb.svelte';
	import { formatNotificationDate } from './notifications-view';

	let {
		item,
		selected,
		onToggleSelected,
		onOpen
	}: {
		item: UserNotification;
		selected: boolean;
		onToggleSelected: (id: string, checked: boolean) => void;
		onOpen: (event: MouseEvent, item: UserNotification) => void;
	} = $props();
</script>

<li
	data-slot="notification-item"
	data-unread={!item.readAt}
	class="flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition {item.readAt
		? 'border-border/60 bg-card/40'
		: 'border-primary/25 bg-card/70 hover:border-primary/45'}"
>
	<a
		href={item.href ? resolve(item.href as '/') : undefined}
		onclick={(event) => onOpen(event, item)}
		class="flex min-w-0 flex-1 items-center gap-3"
	>
		<NotificationThumb
			kind={item.kind}
			coverUrl={item.coverUrl}
			coverBlurhash={item.coverBlurhash}
			alt={item.bookTitle ?? item.title ?? strings.notifications.title}
		/>
		<span class="min-w-0 flex-1">
			{#if item.kind === 'new_chapter'}
				<span
					class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold tracking-wide text-primary uppercase"
				>
					<span>{strings.notifications.newChapter}</span>
					<span class="font-normal tracking-normal text-muted-foreground normal-case">
						{item.bookTitle}{#if item.volumeTitle}
							· {item.volumeTitle}{/if}
					</span>
				</span>
				<span class="mt-1 block text-sm leading-snug font-medium text-foreground">
					{item.title ?? item.chapterTitle}
				</span>
			{:else}
				<span class="block text-sm leading-snug font-medium text-foreground">
					{item.title ?? notificationKindLabel(item.kind)}
				</span>
				{#if item.body}
					<span class="mt-1 block text-xs leading-snug text-muted-foreground">
						{item.body}
					</span>
				{/if}
			{/if}
			<span class="mt-1 block text-[11px] text-muted-foreground tabular-nums">
				{formatNotificationDate(item.createdAt)}
			</span>
		</span>
	</a>
	<label class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center">
		<input
			type="checkbox"
			class="h-4 w-4 cursor-pointer accent-primary"
			checked={selected}
			onchange={(event) => onToggleSelected(item.id, event.currentTarget.checked)}
			aria-label="{strings.notifications.selectItem}: {item.title ??
				item.chapterTitle ??
				notificationKindLabel(item.kind)}"
		/>
	</label>
</li>
