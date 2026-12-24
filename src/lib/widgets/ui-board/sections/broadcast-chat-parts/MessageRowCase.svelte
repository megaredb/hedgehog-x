<script lang="ts">
	import BroadcastMessageRow from '$lib/features/broadcasts/ui/BroadcastMessageRow.svelte';
	import {
		BROADCAST_STARTED_AT,
		HOST_ID,
		ILLUSTRATIONS,
		MENTION_PATTERN,
		MESSAGE_EMOJI,
		MESSAGE_HOST,
		MESSAGE_ILLUSTRATION,
		MESSAGE_MOMENT,
		MESSAGE_MUTED,
		MESSAGE_OWN,
		MESSAGE_PLAIN,
		MESSAGE_REPLY,
		MESSAGE_ROW_HANDLERS,
		MESSAGE_STICKER,
		MOMENTS,
		REACTION_EMOJIS,
		REPLAY_SEGMENTS,
		VIEWER_ID,
		isIllustrationRevealed
	} from './fixtures';

	type MessageRowState =
		| 'default'
		| 'reply'
		| 'reactions'
		| 'illustration'
		| 'moment'
		| 'sticker'
		| 'emoji-only'
		| 'own'
		| 'moderation'
		| 'selected'
		| 'replay';

	let { state }: { state: MessageRowState } = $props();

	const message = $derived.by(() => {
		switch (state) {
			case 'reply':
				return MESSAGE_REPLY;
			case 'reactions':
				return MESSAGE_HOST;
			case 'illustration':
			case 'selected':
				return MESSAGE_ILLUSTRATION;
			case 'moment':
				return MESSAGE_MOMENT;
			case 'sticker':
				return MESSAGE_STICKER;
			case 'emoji-only':
				return MESSAGE_EMOJI;
			case 'own':
				return MESSAGE_OWN;
			case 'moderation':
				return MESSAGE_MUTED;
			case 'replay':
				return MESSAGE_REPLY;
			default:
				return MESSAGE_PLAIN;
		}
	});
	const isReplay = $derived(state === 'replay');
	const isModeration = $derived(state === 'moderation');
	const isSelected = $derived(state === 'selected');
	const currentUserId = $derived(
		state === 'own' || state === 'emoji-only' ? VIEWER_ID : isModeration ? HOST_ID : VIEWER_ID
	);
</script>

<div
	class="w-[420px] rounded-2xl border border-border/50 bg-card/90 px-3 py-3 text-card-foreground shadow-sm"
	data-message-row-state={state}
>
	<BroadcastMessageRow
		{...MESSAGE_ROW_HANDLERS}
		{message}
		kind={isReplay ? 'published' : 'live'}
		{currentUserId}
		mentionPattern={MENTION_PATTERN}
		images={ILLUSTRATIONS}
		moments={MOMENTS}
		reactionEmojis={REACTION_EMOJIS}
		timingIllustrations={true}
		isRevealed={isIllustrationRevealed}
		startedAt={BROADCAST_STARTED_AT}
		replaySegments={isReplay ? REPLAY_SEGMENTS : null}
		highlightedMessageId={null}
		hostUserId={HOST_ID}
		chatOpen={true}
		myMute={null}
		isAuthorMuted={isModeration}
		canModerateChat={isModeration}
		canSaveClips={true}
		clipSaveStatus={{}}
		selectionMode={isSelected}
		selected={isSelected}
		onToggleSelect={() => {}}
		onSelectMessage={() => {}}
	/>
</div>
