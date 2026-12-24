<script lang="ts">
	import { Check, Coins, Send } from '@lucide/svelte';
	import { tick } from 'svelte';
	import { Button } from '$lib/shared/ui/button';
	import type { BroadcastIllustration, BroadcastProgramMoment } from '$lib/entities/broadcast';
	import {
		recentEmojisFromSentBodies,
		type BroadcastGifPack,
		type BroadcastStickerPack
	} from '$lib/entities/broadcast';
	import type { MyBroadcastMute } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import BroadcastComposerAttachments from '$lib/features/broadcasts/ui/BroadcastComposerAttachments.svelte';
	import ComposerAttachmentMenu from './chat-parts/ComposerAttachmentMenu.svelte';
	import ComposerEditingNotice from './chat-parts/ComposerEditingNotice.svelte';
	import ComposerEmojiTrigger from './chat-parts/ComposerEmojiTrigger.svelte';
	import ComposerMuteNotice from './chat-parts/ComposerMuteNotice.svelte';
	import ComposerStatusBar from './chat-parts/ComposerStatusBar.svelte';
	import ComposerTextarea from './chat-parts/ComposerTextarea.svelte';

	interface Props {
		chatText?: string;
		chatInputEl?: HTMLTextAreaElement | null;
		attachMenuOpen?: boolean;
		attachMenuEl?: HTMLDivElement | null;
		inputMirrorEl?: HTMLDivElement | null;
		mentionPattern: RegExp | null;
		maxLength: number;
		sending: boolean;
		chatError: string | null;
		showLinkHint: boolean;
		pendingLink: string | null;
		pendingPreview: { image?: string | null } | null;
		pendingIllustrations: BroadcastIllustration[];
		pendingMoments: BroadcastProgramMoment[];
		replyTo: { name: string; body: string } | null;
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		myMute?: MyBroadcastMute | null;
		slowModeSeconds?: number;
		slowModeWaitSeconds?: number;
		canManage?: boolean;
		className?: string;
		onSend: (event: SubmitEvent) => void;
		onInput: () => void;
		onPasteLink: (event: ClipboardEvent) => void;
		onKeydown: (event: KeyboardEvent) => void;
		onSyncScroll: () => void;
		onOpenUserPicker: () => void;
		onOpenIllustrationPicker: () => void;
		onOpenMomentPicker: () => void;
		onOpenDonatePicker: () => void;
		onClearReply: () => void;
		onRemoveLink: () => void;
		onRemoveIllustration: (id: string) => void;
		onRemoveMoment: (key: string) => void;
		recentEmojiBodies?: string[];
		recentStickerIds?: string[];
		recentGifIds?: string[];
		stickerPacks?: BroadcastStickerPack[];
		gifPacks?: BroadcastGifPack[];
		onSendSticker?: (id: string) => void | Promise<boolean | void>;
		onSendGif?: (id: string) => void | Promise<boolean | void>;
		onOpenEmojiPicker: () => void;
		emojiPickerOpen?: boolean;
		editing?: boolean;
		onCancelEdit?: () => void;
	}

	let {
		chatText = $bindable(''),
		chatInputEl = $bindable(null),
		attachMenuOpen = $bindable(false),
		attachMenuEl = $bindable(null),
		inputMirrorEl = $bindable(null),
		mentionPattern,
		maxLength,
		sending,
		chatError,
		showLinkHint,
		pendingLink,
		pendingPreview,
		pendingIllustrations,
		pendingMoments,
		replyTo,
		timingIllustrations,
		isRevealed,
		myMute = null,
		slowModeSeconds = 0,
		slowModeWaitSeconds = 0,
		canManage = false,
		className = '',
		onSend,
		onInput,
		onPasteLink,
		onKeydown,
		onSyncScroll,
		onOpenUserPicker,
		onOpenIllustrationPicker,
		onOpenMomentPicker,
		onOpenDonatePicker,
		onClearReply,
		onRemoveLink,
		onRemoveIllustration,
		onRemoveMoment,
		recentEmojiBodies = [],
		recentStickerIds = [],
		recentGifIds = [],
		stickerPacks = [],
		gifPacks = [],
		onSendSticker,
		onSendGif,
		onOpenEmojiPicker,
		emojiPickerOpen = false,
		editing = false,
		onCancelEdit
	}: Props = $props();

	const recentEmojis = $derived(recentEmojisFromSentBodies(recentEmojiBodies));
	const inputPlaceholder = $derived(
		editing
			? 'Изменить сообщение…'
			: myMute
				? strings.broadcasts.chatInputMutedPlaceholder
				: pendingLink
					? strings.broadcasts.chatInputAddTextPlaceholder
					: strings.broadcasts.chatInputPlaceholder
	);
	let emojiOpen = $state(false);
	let emojiWrapEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		if (myMute) {
			attachMenuOpen = false;
			emojiOpen = false;
		}
	});

	$effect(() => {
		if (!emojiOpen || typeof window === 'undefined') return;
		const onDown = (event: PointerEvent) => {
			if (emojiWrapEl && !emojiWrapEl.contains(event.target as Node)) emojiOpen = false;
		};
		window.addEventListener('pointerdown', onDown, true);
		return () => window.removeEventListener('pointerdown', onDown, true);
	});

	function toggleEmojiPicker() {
		if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
			emojiOpen = false;
			onOpenEmojiPicker();
			return;
		}
		emojiOpen = !emojiOpen;
	}

	function insertEmoji(emoji: string) {
		const el = chatInputEl;
		const start = el?.selectionStart ?? chatText.length;
		const end = el?.selectionEnd ?? start;
		chatText = chatText.slice(0, start) + emoji + chatText.slice(end);
		onInput();
		void tick().then(() => {
			el?.focus();
			const cursor = start + emoji.length;
			el?.setSelectionRange(cursor, cursor);
		});
	}
</script>

<form class="border-t border-border/40 p-3 max-lg:landscape:p-2 {className}" onsubmit={onSend}>
	{#if myMute}
		<ComposerMuteNotice {myMute} />
	{/if}
	{#if editing}
		<ComposerEditingNotice {onCancelEdit} />
	{/if}
	<BroadcastComposerAttachments
		{replyTo}
		{onClearReply}
		{pendingLink}
		{pendingPreview}
		{onRemoveLink}
		{pendingIllustrations}
		{pendingMoments}
		{timingIllustrations}
		{isRevealed}
		{onRemoveIllustration}
		{onRemoveMoment}
	/>
	<div class="flex gap-2">
		<ComposerAttachmentMenu
			bind:open={attachMenuOpen}
			bind:menuEl={attachMenuEl}
			disabled={Boolean(myMute) || editing}
			{onOpenUserPicker}
			{onOpenIllustrationPicker}
			{onOpenMomentPicker}
		/>
		<button
			type="button"
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-input bg-transparent text-warning-500 transition hover:bg-warning-500/10"
			onclick={onOpenDonatePicker}
			aria-label={strings.broadcasts.donateAria}><Coins class="h-4 w-4" /></button
		>
		<ComposerTextarea
			bind:value={chatText}
			bind:inputEl={chatInputEl}
			bind:mirrorEl={inputMirrorEl}
			{mentionPattern}
			{maxLength}
			disabled={Boolean(myMute)}
			placeholder={inputPlaceholder}
			ariaLabel={strings.broadcasts.chatInputAria}
			{onInput}
			onPaste={onPasteLink}
			{onKeydown}
			onScroll={onSyncScroll}
		/>
		<ComposerEmojiTrigger
			bind:open={emojiOpen}
			bind:wrapEl={emojiWrapEl}
			disabled={Boolean(myMute)}
			expanded={emojiOpen || emojiPickerOpen}
			onToggle={toggleEmojiPicker}
			onPick={insertEmoji}
			onClose={() => (emojiOpen = false)}
			{recentEmojis}
			{recentStickerIds}
			{recentGifIds}
			{stickerPacks}
			{gifPacks}
			{onSendSticker}
			{onSendGif}
		/>
		<Button
			type="submit"
			size="icon"
			disabled={Boolean(myMute) ||
				(!canManage && slowModeWaitSeconds > 0) ||
				sending ||
				(!chatText.trim() &&
					!pendingLink &&
					pendingIllustrations.length === 0 &&
					pendingMoments.length === 0)}
			aria-label={editing ? 'Сохранить изменения' : strings.broadcasts.sendAria}
			>{#if editing}<Check class="h-4 w-4" />{:else}<Send class="h-4 w-4" />{/if}</Button
		>
	</div>
	<ComposerStatusBar
		{canManage}
		{slowModeWaitSeconds}
		{slowModeSeconds}
		chatTextLength={chatText.length}
		{maxLength}
		{chatError}
		{showLinkHint}
	/>
</form>
