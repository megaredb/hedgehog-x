<script lang="ts">
	import BroadcastChatList from '$lib/features/broadcasts/ui/BroadcastChatList.svelte';
	import { strings } from '$lib/shared/constants';
	import {
		BROADCAST_STARTED_AT,
		CHAT_LIST_HANDLERS,
		HOST_ID,
		LIVE_MESSAGES,
		MUTED_IDS,
		MY_MUTE,
		NO_MUTED_IDS,
		PINNED_MESSAGE,
		REACTION_EMOJIS,
		REPLAY_MESSAGES,
		REPLAY_SEGMENTS,
		VIEWER_ID,
		VIEWER_NAME,
		ILLUSTRATIONS,
		MOMENTS,
		MENTION_PATTERN,
		isIllustrationRevealed
	} from './fixtures';

	type ChatListState =
		| 'live'
		| 'replay'
		| 'empty'
		| 'scheduled-closed'
		| 'notice'
		| 'owner'
		| 'muted'
		| 'loading-older';

	let { state }: { state: ChatListState } = $props();

	const isReplay = $derived(state === 'replay');
	const isOwner = $derived(state === 'owner');
	const kind = $derived(
		isReplay ? 'published' : state === 'scheduled-closed' ? 'scheduled' : 'live'
	);
	const chatOpen = $derived(state !== 'scheduled-closed');
	const visibleMessages = $derived(
		isReplay
			? REPLAY_MESSAGES
			: state === 'empty' || state === 'scheduled-closed'
				? []
				: LIVE_MESSAGES
	);
	const newestMessages = $derived([...visibleMessages].reverse());
	const currentUserId = $derived(isOwner ? HOST_ID : VIEWER_ID);
	const currentUserName = $derived(isOwner ? 'Марк' : VIEWER_NAME);
	const pinnedMessage = $derived(
		state === 'live' || state === 'replay' || state === 'owner' ? PINNED_MESSAGE : null
	);
	const chatNotice = $derived(state === 'notice' ? strings.broadcasts.chatMessageNotFound : null);
	const highlightedMessageId = $derived(state === 'notice' ? 'm-3' : null);
	const myMute = $derived(state === 'muted' ? MY_MUTE : null);
	const hasMoreMessages = $derived(state === 'loading-older');
	const loadingOlder = $derived(state === 'loading-older');
</script>

<div
	class="flex h-[560px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
	data-chat-list-state={state}
>
	<BroadcastChatList
		{...CHAT_LIST_HANDLERS}
		{visibleMessages}
		{newestMessages}
		{pinnedMessage}
		hostUserId={HOST_ID}
		{kind}
		{chatOpen}
		{myMute}
		mutedUserIds={isOwner ? MUTED_IDS : NO_MUTED_IDS}
		{chatNotice}
		{currentUserId}
		{currentUserName}
		mentionPattern={MENTION_PATTERN}
		images={ILLUSTRATIONS}
		moments={MOMENTS}
		reactionEmojis={REACTION_EMOJIS}
		timingIllustrations={true}
		isRevealed={isIllustrationRevealed}
		startedAt={BROADCAST_STARTED_AT}
		replaySegments={isReplay ? REPLAY_SEGMENTS : null}
		{highlightedMessageId}
		canModerateChat={isOwner}
		canSaveClips={true}
		clipSaveStatus={{}}
		{hasMoreMessages}
		{loadingOlder}
	/>
</div>
