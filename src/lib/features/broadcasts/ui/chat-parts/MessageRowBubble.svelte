<script lang="ts">
	import type {
		BroadcastChatRowMessage,
		BroadcastIllustration,
		BroadcastProgramMoment,
		ChatMentionSegment
	} from '$lib/entities/broadcast';
	import MessageRowContent from './MessageRowContent.svelte';
	import MessageRowLinkPreview from './MessageRowLinkPreview.svelte';
	import MessageRowReplyPreview from './MessageRowReplyPreview.svelte';
	import MessageRowTaggedImages from './MessageRowTaggedImages.svelte';
	import MessageRowTaggedMoments from './MessageRowTaggedMoments.svelte';

	interface Props {
		message: BroadcastChatRowMessage;
		highlighted: boolean;
		isBubbleless: boolean;
		lifetime: boolean;
		subscribed: boolean;
		bodyText: string;
		bodySegments: ChatMentionSegment[];
		emojiOnlyParts: string[] | null;
		emojiOnlySizeClass: string;
		taggedImages: BroadcastIllustration[];
		taggedMoments: BroadcastProgramMoment[];
		taggedSpoiler: boolean;
		link: string | null;
		onScrollToMessage: (id: string | null) => void;
		onBookmarkClipId: (link: string) => string | null;
		isOwnSharedClip: (id: string) => boolean;
		onSaveSharedClip: (id: string) => void;
		canSaveClips: boolean;
		clipSaveStatus: Record<string, string>;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
	}

	let {
		message,
		highlighted,
		isBubbleless,
		lifetime,
		subscribed,
		bodyText,
		bodySegments,
		emojiOnlyParts,
		emojiOnlySizeClass,
		taggedImages,
		taggedMoments,
		taggedSpoiler,
		link,
		onScrollToMessage,
		onBookmarkClipId,
		isOwnSharedClip,
		onSaveSharedClip,
		canSaveClips,
		clipSaveStatus,
		onOpenImage
	}: Props = $props();
</script>

<div
	class={isBubbleless
		? 'w-fit max-w-full min-w-0'
		: `chat-message-bubble w-fit max-w-full min-w-0 rounded-2xl rounded-tl-sm border px-2.5 py-1.5 transition-colors duration-500 ${
				lifetime
					? 'border-warning-400/25 bg-warning-500/10'
					: subscribed
						? 'border-success-400/20 bg-success-500/8'
						: 'border-border/50 bg-muted/50'
			}`}
	style={highlighted
		? 'background-color: color-mix(in oklch, var(--color-primary) 16%, transparent);'
		: ''}
>
	{#if message.replyToId}
		<MessageRowReplyPreview
			replyToId={message.replyToId ?? null}
			replyToName={message.replyToName}
			replyToBody={message.replyToBody}
			onScroll={onScrollToMessage}
		/>
	{/if}
	<MessageRowContent
		{bodyText}
		{bodySegments}
		{emojiOnlyParts}
		{emojiOnlySizeClass}
		sticker={message.sticker}
		gif={message.gif}
	/>
	<MessageRowTaggedImages
		{taggedImages}
		{taggedSpoiler}
		hasIntro={Boolean(bodyText || message.replyToId)}
		{onOpenImage}
	/>
	<MessageRowTaggedMoments {taggedMoments} />
	{#if link}
		<MessageRowLinkPreview
			{message}
			{link}
			{canSaveClips}
			{clipSaveStatus}
			{onBookmarkClipId}
			{isOwnSharedClip}
			{onSaveSharedClip}
			{onOpenImage}
		/>
	{/if}
</div>

<style>
	.chat-message-bubble {
		align-self: flex-start;
		height: auto;
		min-height: 0;
	}
</style>
