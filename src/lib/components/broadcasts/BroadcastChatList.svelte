<script lang="ts">
	import type { BroadcastChatRowMessage } from '$lib/broadcasts/chat-view';
	import BroadcastMessageRow from './BroadcastMessageRow.svelte';

	interface Image {
		id: string;
		imageUrl: string;
		caption: string | null;
		showAtSeconds: number;
	}

	interface Props {
		messagesEl?: HTMLDivElement | null;
		visibleMessages: BroadcastChatRowMessage[];
		newestMessages: BroadcastChatRowMessage[];
		kind: string;
		chatOpen: boolean;
		currentUserId: string | null;
		mentionPattern: RegExp | null;
		images: Image[];
		timingIllustrations: boolean;
		pageTimelineTime: number;
		highlightedMessageId: string | null;
		canManage: boolean;
		canSaveClips: boolean;
		clipSaveStatus: Record<string, string>;
		hasMoreMessages: boolean;
		loadingOlder: boolean;
		className?: string;
		onScroll: (event: Event) => void;
		onScrollToMessage: (id: string | null) => void;
		onBookmarkClipId: (link: string) => string | null;
		isOwnSharedClip: (id: string) => boolean;
		onSaveSharedClip: (id: string) => void;
		onReact: (id: string, emoji: string) => void;
		onReply: (message: BroadcastChatRowMessage) => void;
		onDelete: (id: string) => void;
		onLoadOlder: () => void;
	}

	let {
		messagesEl = $bindable(null),
		visibleMessages,
		newestMessages,
		kind,
		chatOpen,
		currentUserId,
		mentionPattern,
		images,
		timingIllustrations,
		pageTimelineTime,
		highlightedMessageId,
		canManage,
		canSaveClips,
		clipSaveStatus,
		hasMoreMessages,
		loadingOlder,
		className = '',
		onScroll,
		onScrollToMessage,
		onBookmarkClipId,
		isOwnSharedClip,
		onSaveSharedClip,
		onReact,
		onReply,
		onDelete,
		onLoadOlder
	}: Props = $props();
</script>

<div
	bind:this={messagesEl}
	role="log"
	aria-live="polite"
	aria-relevant="additions"
	aria-label="Сообщения чата"
	onscroll={onScroll}
	class="chat-scroll flex min-h-0 min-w-0 flex-1 flex-col-reverse gap-3 overflow-x-hidden overflow-y-auto p-4 {className}"
>
	<div class="contents">
		<div class="contents">
			{#if visibleMessages.length === 0}<p class="py-10 text-center text-xs text-muted-foreground">
					{kind === 'scheduled' && !chatOpen
						? 'Чат откроется за час до начала трансляции.'
						: 'Сообщений пока нет. Будьте первым.'}
				</p>{/if}
			{#each newestMessages as message (message.id)}
				<BroadcastMessageRow
					{message}
					{kind}
					{currentUserId}
					{mentionPattern}
					{images}
					{timingIllustrations}
					{pageTimelineTime}
					{highlightedMessageId}
					{chatOpen}
					{canManage}
					{canSaveClips}
					{clipSaveStatus}
					{onScrollToMessage}
					{onBookmarkClipId}
					{isOwnSharedClip}
					{onSaveSharedClip}
					{onReact}
					{onReply}
					{onDelete}
				/>
			{/each}
			{#if hasMoreMessages}
				<button
					type="button"
					class="mx-auto rounded-full border border-border/40 bg-background/70 px-3 py-1 text-[10px] text-muted-foreground transition hover:bg-muted"
					onclick={onLoadOlder}
					disabled={loadingOlder}
				>
					{loadingOlder ? 'Загрузка…' : 'Загрузить ранее'}
				</button>
			{/if}
		</div>
	</div>
</div>
