<script lang="ts">
	import { Pin } from '@lucide/svelte';
	import type { ChatPinnedMessage } from '$lib/entities/chat';
	import {
		ChatPinnedMessageButton,
		ChatPinnedUnpinButton,
		PINNED_BANNER_UNPIN_ARIA,
		PINNED_BANNER_UNPIN_TITLE,
		chatPinnedBannerView,
		pinnedAuthorName
	} from './chat-banner-parts';

	interface Props {
		pinnedMessage?: ChatPinnedMessage | null;
		canModerateChat?: boolean;
		pinnedBy?: (name: string) => string;
		unpinTitle?: string;
		unpinAria?: string;
		onJump?: (messageId: string) => void;
		onUnpin?: () => void;
	}

	let {
		pinnedMessage = null,
		canModerateChat = false,
		pinnedBy,
		unpinTitle = PINNED_BANNER_UNPIN_TITLE,
		unpinAria = PINNED_BANNER_UNPIN_ARIA,
		onJump,
		onUnpin
	}: Props = $props();

	const view = $derived(chatPinnedBannerView(pinnedMessage, canModerateChat, onUnpin));
</script>

{#if view.visible && pinnedMessage}
	<div
		class="flex shrink-0 items-center gap-2 border-b border-primary/20 bg-primary/10 px-3 py-2 text-xs"
	>
		<Pin class="h-3.5 w-3.5 shrink-0 text-primary" />
		<ChatPinnedMessageButton
			author={pinnedAuthorName(pinnedMessage.name, pinnedBy)}
			body={pinnedMessage.body}
			onJump={() => onJump?.(pinnedMessage.id)}
		/>
		{#if view.canUnpin && onUnpin}
			<ChatPinnedUnpinButton title={unpinTitle} ariaLabel={unpinAria} {onUnpin} />
		{/if}
	</div>
{/if}
