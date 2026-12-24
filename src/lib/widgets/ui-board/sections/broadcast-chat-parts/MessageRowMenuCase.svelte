<script lang="ts">
	import { reactionEmojisSelectedFirst } from '$lib/entities/broadcast';
	import MessageRowContextMenu from '$lib/features/broadcasts/ui/chat-parts/MessageRowContextMenu.svelte';
	import { resolveMessageTimingView } from '$lib/features/broadcasts/ui/chat-parts/messageRowView';
	import {
		BROADCAST_STARTED_AT,
		MESSAGE_HOST,
		MESSAGE_MUTED,
		MESSAGE_OWN,
		REACTION_EMOJIS
	} from './fixtures';

	type MenuState = 'main' | 'react' | 'mute' | 'delete' | 'confirmPurge';

	let { variant }: { variant: MenuState } = $props();

	const message = $derived(
		variant === 'main' ? MESSAGE_OWN : variant === 'react' ? MESSAGE_HOST : MESSAGE_MUTED
	);
	const timing = $derived(resolveMessageTimingView(message, 'live', BROADCAST_STARTED_AT, null));
	const orderedReactionEmojis = $derived(
		reactionEmojisSelectedFirst(REACTION_EMOJIS, message.myReaction)
	);
	const quickReactionEmojis = $derived(orderedReactionEmojis.slice(0, 7));
	const canEditOwn = $derived(variant === 'main');
	const canDeleteOwn = $derived(variant === 'main');
	const isModeration = $derived(variant !== 'main' && variant !== 'react');
	const canMuteAuthor = $derived(isModeration);
	const isAuthorMuted = $derived(variant === 'mute');

	let open = $state(false);
	let view = $state<MenuState>('main');
	let x = $state(0);
	let y = $state(0);
	let triggerEl = $state<HTMLButtonElement | null>(null);

	function showMenu() {
		view = variant;
		if (triggerEl && typeof window !== 'undefined') {
			const rect = triggerEl.getBoundingClientRect();
			x = Math.max(8, Math.min(rect.left, window.innerWidth - 280));
			y = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 430));
		}
		open = true;
	}
</script>

<div data-message-menu-case={variant}>
	<button
		bind:this={triggerEl}
		type="button"
		class="rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs transition hover:bg-muted"
		onclick={showMenu}>Открыть меню · {variant}</button
	>
</div>

<MessageRowContextMenu
	bind:open
	bind:view
	bind:x
	bind:y
	{message}
	isPinned={false}
	canReact={true}
	canInteract={true}
	{canEditOwn}
	{canDeleteOwn}
	canModerateChat={true}
	{canMuteAuthor}
	{isAuthorMuted}
	readOnly={false}
	reactionEmojis={REACTION_EMOJIS}
	{quickReactionEmojis}
	{orderedReactionEmojis}
	sentTimeFullLabel={timing.sentTimeFullLabel}
	programTimeLabel={timing.programTimeLabel}
	chapterTimeLabel={timing.chapterTimeLabel}
	onReact={() => {}}
	onReply={() => {}}
	onDelete={() => {}}
	onStartEditMessage={() => {}}
	onPin={() => {}}
	onPurgeUser={async () => true}
	onMuteUser={() => {}}
	onUnmuteUser={() => {}}
	onSelectMessage={() => {}}
/>
