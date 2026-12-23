<script lang="ts">
	import { Pin, PinOff } from '@lucide/svelte';
	import type { ChatPinnedMessage } from '$lib/entities/chat';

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
		pinnedBy = (name) => name,
		unpinTitle = 'Открепить',
		unpinAria = 'Открепить закреплённое сообщение',
		onJump,
		onUnpin
	}: Props = $props();
</script>

{#if pinnedMessage}
	<div
		class="flex shrink-0 items-center gap-2 border-b border-primary/20 bg-primary/10 px-3 py-2 text-xs"
	>
		<Pin class="h-3.5 w-3.5 shrink-0 text-primary" />
		<button
			type="button"
			class="min-w-0 flex-1 text-left transition hover:opacity-85"
			onclick={() => onJump?.(pinnedMessage.id)}
		>
			<span class="block truncate text-[10px] font-bold text-primary">
				{pinnedBy(pinnedMessage.name)}
			</span>
			<span class="block truncate text-[11px] text-foreground">
				{pinnedMessage.body}
			</span>
		</button>
		{#if canModerateChat && onUnpin}
			<button
				type="button"
				class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
				onclick={onUnpin}
				title={unpinTitle}
				aria-label={unpinAria}
			>
				<PinOff class="h-3.5 w-3.5" />
			</button>
		{/if}
	</div>
{/if}
