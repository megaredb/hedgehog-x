<script lang="ts">
	import {
		activeReactionsSelectedFirst,
		displayBody,
		emojiOnlyGraphemes,
		splitMentions
	} from '$lib/entities/broadcast';
	import MessageRowContent from '$lib/features/broadcasts/ui/chat-parts/MessageRowContent.svelte';
	import MessageRowHeader from '$lib/features/broadcasts/ui/chat-parts/MessageRowHeader.svelte';
	import MessageRowLinkPreview from '$lib/features/broadcasts/ui/chat-parts/MessageRowLinkPreview.svelte';
	import MessageRowReactions from '$lib/features/broadcasts/ui/chat-parts/MessageRowReactions.svelte';
	import MessageRowReplyPreview from '$lib/features/broadcasts/ui/chat-parts/MessageRowReplyPreview.svelte';
	import MessageRowTaggedImages from '$lib/features/broadcasts/ui/chat-parts/MessageRowTaggedImages.svelte';
	import MessageRowTaggedMoments from '$lib/features/broadcasts/ui/chat-parts/MessageRowTaggedMoments.svelte';
	import {
		emojiOnlySizeClass,
		resolveMessageTimingView
	} from '$lib/features/broadcasts/ui/chat-parts/messageRowView';
	import {
		BROADCAST_STARTED_AT,
		ILLUSTRATIONS,
		MENTION_PATTERN,
		MESSAGE_EMOJI,
		MESSAGE_HOST,
		MESSAGE_ILLUSTRATION,
		MESSAGE_LINK,
		MESSAGE_MOMENT,
		MESSAGE_REPLY,
		MESSAGE_STICKER,
		MOMENTS
	} from './fixtures';

	type RowPart =
		| 'header'
		| 'header-muted'
		| 'reply'
		| 'content'
		| 'content-emoji'
		| 'content-sticker'
		| 'images'
		| 'images-spoiler'
		| 'moments'
		| 'link'
		| 'reactions';

	let { part }: { part: RowPart } = $props();

	const textBody = $derived(displayBody(MESSAGE_ILLUSTRATION.body));
	const textSegments = $derived(splitMentions(textBody, MENTION_PATTERN));
	const emojiBodyText = $derived(displayBody(MESSAGE_EMOJI.body));
	const emojiSegments = $derived(splitMentions(emojiBodyText, MENTION_PATTERN));
	const emojiParts = $derived(emojiOnlyGraphemes(MESSAGE_EMOJI.body));
	const stickerBody = $derived(MESSAGE_STICKER.body.trim());
	const stickerSegments = $derived(splitMentions(stickerBody, MENTION_PATTERN));
	const hostTiming = $derived(
		resolveMessageTimingView(MESSAGE_HOST, 'live', BROADCAST_STARTED_AT, null)
	);
	const mutedTiming = $derived(
		resolveMessageTimingView(MESSAGE_MOMENT, 'live', BROADCAST_STARTED_AT, null)
	);
	const hostReactions = $derived(
		activeReactionsSelectedFirst(MESSAGE_HOST.reactions, MESSAGE_HOST.myReaction)
	);
	const taggedImages = $derived(
		ILLUSTRATIONS.filter((image) =>
			(MESSAGE_ILLUSTRATION.taggedIllustrationIds ?? []).includes(image.id)
		)
	);
	const taggedMoments = $derived(
		MOMENTS.filter((moment) => (MESSAGE_MOMENT.taggedMomentKeys ?? []).includes(moment.key))
	);
</script>

<div
	class="w-[360px] rounded-2xl border border-border/50 bg-card/90 p-3 text-card-foreground shadow-sm"
	data-message-row-part={part}
>
	{#if part === 'header'}
		<MessageRowHeader
			message={MESSAGE_HOST}
			canModerateChat={true}
			isAuthorMuted={false}
			sentTimeLabel={hostTiming.sentTimeLabel}
			sentTimeFullLabel={hostTiming.sentTimeFullLabel}
			recordedTimeTitle={hostTiming.recordedTimeTitle}
		/>
	{:else if part === 'header-muted'}
		<MessageRowHeader
			message={MESSAGE_MOMENT}
			canModerateChat={true}
			isAuthorMuted={true}
			sentTimeLabel={mutedTiming.sentTimeLabel}
			sentTimeFullLabel={mutedTiming.sentTimeFullLabel}
			recordedTimeTitle={mutedTiming.recordedTimeTitle}
		/>
	{:else if part === 'reply'}
		<MessageRowReplyPreview
			replyToId={MESSAGE_REPLY.replyToId ?? null}
			replyToName={MESSAGE_REPLY.replyToName}
			replyToBody={MESSAGE_REPLY.replyToBody}
			onScroll={() => {}}
		/>
	{:else if part === 'content'}
		<MessageRowContent
			bodyText={textBody}
			bodySegments={textSegments}
			emojiOnlyParts={null}
			emojiOnlySizeClass="text-xl"
			sticker={null}
			gif={null}
		/>
	{:else if part === 'content-emoji'}
		<MessageRowContent
			bodyText={emojiBodyText}
			bodySegments={emojiSegments}
			emojiOnlyParts={emojiParts}
			emojiOnlySizeClass={emojiOnlySizeClass(emojiParts?.length ?? 0)}
			sticker={null}
			gif={null}
		/>
	{:else if part === 'content-sticker'}
		<MessageRowContent
			bodyText={stickerBody}
			bodySegments={stickerSegments}
			emojiOnlyParts={null}
			emojiOnlySizeClass="text-xl"
			sticker={MESSAGE_STICKER.sticker}
			gif={null}
		/>
	{:else if part === 'images'}
		<MessageRowTaggedImages
			{taggedImages}
			taggedSpoiler={false}
			hasIntro={true}
			onOpenImage={() => {}}
		/>
	{:else if part === 'images-spoiler'}
		<MessageRowTaggedImages
			taggedImages={[ILLUSTRATIONS[3]]}
			taggedSpoiler={true}
			hasIntro={true}
			onOpenImage={() => {}}
		/>
	{:else if part === 'moments'}
		<MessageRowTaggedMoments {taggedMoments} />
	{:else if part === 'link'}
		<MessageRowLinkPreview
			message={MESSAGE_LINK}
			link={MESSAGE_LINK.linkUrl ?? ''}
			canSaveClips={true}
			clipSaveStatus={{}}
			onBookmarkClipId={() => 'clip-1'}
			isOwnSharedClip={() => false}
			onSaveSharedClip={() => {}}
			onOpenImage={() => {}}
		/>
	{:else}
		<MessageRowReactions
			activeReactions={hostReactions}
			myReaction={MESSAGE_HOST.myReaction}
			canReact={true}
			onReact={() => {}}
		/>
	{/if}
</div>
