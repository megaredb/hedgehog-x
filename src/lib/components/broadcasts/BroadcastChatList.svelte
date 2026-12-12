<script lang="ts">
	import { Pin, PinOff } from '@lucide/svelte';
	import type { BroadcastChatRowMessage } from '$lib/broadcasts/chat-view';
	import type { BroadcastPinnedMessage, MuteDurationMinutes } from '$lib/broadcasts/domain';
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
		pinnedMessage?: BroadcastPinnedMessage | null;
		hostUserId?: string | null;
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
		onPin?: (messageId: string | null) => void;
		onPurgeUser?: (userId: string, name: string) => void;
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
		onLoadOlder: () => void;
	}

	let {
		messagesEl = $bindable(null),
		visibleMessages,
		newestMessages,
		pinnedMessage = null,
		hostUserId = null,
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
		onPin,
		onPurgeUser,
		onMuteUser,
		onOpenImage,
		onLoadOlder
	}: Props = $props();
</script>

<div class="flex min-h-0 min-w-0 flex-1 flex-col {className}">
	{#if pinnedMessage}
		<div
			class="flex shrink-0 items-center gap-2 border-b border-primary/20 bg-primary/10 px-3 py-2 text-xs"
		>
			<Pin class="h-3.5 w-3.5 shrink-0 text-primary" />
			<button
				type="button"
				class="min-w-0 flex-1 text-left transition hover:opacity-85"
				onclick={() => onScrollToMessage(pinnedMessage.id)}
			>
				<span class="block truncate text-[10px] font-bold text-primary">
					Закреплено · {pinnedMessage.name}
				</span>
				<span class="block truncate text-[11px] text-foreground">
					{pinnedMessage.body}
				</span>
			</button>
			{#if canManage && onPin}
				<button
					type="button"
					class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
					onclick={() => onPin(null)}
					title="Открепить"
					aria-label="Открепить сообщение"
				>
					<PinOff class="h-3.5 w-3.5" />
				</button>
			{/if}
		</div>
	{/if}

	<div
		bind:this={messagesEl}
		role="log"
		aria-live="polite"
		aria-relevant="additions"
		aria-label="Сообщения чата"
		onscroll={onScroll}
		class="chat-scroll flex min-h-0 min-w-0 flex-1 flex-col-reverse gap-3 overflow-x-hidden overflow-y-auto p-4"
	>
		<div class="contents">
			<div class="contents">
				{#if visibleMessages.length === 0}<p
						class="py-10 text-center text-xs text-muted-foreground"
					>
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
						pinnedMessageId={pinnedMessage?.id ?? null}
						{hostUserId}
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
						{onPin}
						{onPurgeUser}
						{onMuteUser}
						{onOpenImage}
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
</div>
