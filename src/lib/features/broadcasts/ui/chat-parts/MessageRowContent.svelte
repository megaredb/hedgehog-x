<script lang="ts">
	import type {
		BroadcastChatGif,
		BroadcastChatSticker,
		ChatMentionSegment
	} from '$lib/entities/broadcast';
	import BroadcastStickerMedia from '../BroadcastStickerMedia.svelte';

	interface Props {
		bodyText: string;
		bodySegments: ChatMentionSegment[];
		emojiOnlyParts: string[] | null;
		emojiOnlySizeClass: string;
		sticker?: BroadcastChatSticker | null;
		gif?: BroadcastChatGif | null;
	}

	let { bodyText, bodySegments, emojiOnlyParts, emojiOnlySizeClass, sticker, gif }: Props =
		$props();
</script>

{#if emojiOnlyParts}
	<p class="leading-none [overflow-wrap:anywhere] whitespace-pre-wrap {emojiOnlySizeClass}">
		{emojiOnlyParts.join('')}
	</p>
{:else if bodyText}
	<p class="text-xs leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
		{#each bodySegments as segment, index (index)}{#if segment.mention}<span
					class="font-semibold text-info-400">{segment.text}</span
				>{:else}{segment.text}{/if}{/each}
	</p>
{/if}
{#if sticker}
	<div class={bodyText ? 'mt-1.5' : ''}>
		<BroadcastStickerMedia
			mediaUrl={sticker.mediaUrl}
			mediaType={sticker.mediaType}
			alt={sticker.packTitle ?? 'Стикер'}
		/>
	</div>
{:else if gif}
	<video
		src={gif.mediaUrl}
		class="{bodyText ? 'mt-1.5' : ''} max-h-60 max-w-[220px] rounded-xl"
		autoplay
		loop
		muted
		playsinline
		aria-label={gif.title}
	></video>
{/if}
