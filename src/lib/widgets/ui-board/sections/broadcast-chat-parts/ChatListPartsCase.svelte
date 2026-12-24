<script lang="ts">
	import ChatListScrollButtons from '$lib/features/broadcasts/ui/chat-parts/ChatListScrollButtons.svelte';
	import ChatListSelectionBar from '$lib/features/broadcasts/ui/chat-parts/ChatListSelectionBar.svelte';
	import ChatListSkeleton from '$lib/features/broadcasts/ui/chat-parts/ChatListSkeleton.svelte';

	type ChatListPartState = 'skeleton' | 'selection' | 'selection-empty' | 'scroll';

	let { variant }: { variant: ChatListPartState } = $props();
</script>

{#if variant === 'skeleton'}
	<div
		class="relative h-[260px] w-[340px] overflow-hidden rounded-2xl border border-border/50 bg-card/90"
		data-chat-list-part={variant}
	>
		<ChatListSkeleton />
	</div>
{:else if variant === 'selection' || variant === 'selection-empty'}
	<div
		class="w-[340px] overflow-hidden rounded-2xl border border-border/50 bg-card/90"
		data-chat-list-part={variant}
	>
		<ChatListSelectionBar
			count={variant === 'selection' ? 2 : 0}
			deleting={false}
			onCancel={() => {}}
			onCopy={() => {}}
			onDelete={() => {}}
		/>
	</div>
{:else}
	<div
		class="relative h-[160px] w-[340px] rounded-2xl border border-border/50 bg-card/90"
		data-chat-list-part={variant}
	>
		<ChatListScrollButtons
			mentionCount={3}
			awayFromBottom={true}
			onNextMention={() => {}}
			onJumpToBottom={() => {}}
		/>
	</div>
{/if}
