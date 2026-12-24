<script lang="ts">
	import {
		Check,
		Coins,
		Image as ImageIcon,
		ListMusic,
		Paperclip,
		Pencil,
		Send,
		Smile,
		Users,
		X
	} from '@lucide/svelte';
	import { tick } from 'svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { splitMentions } from '$lib/entities/broadcast';
	import type { MyBroadcastMute } from '$lib/entities/broadcast';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
	import {
		recentEmojisFromSentBodies,
		type BroadcastGifPack,
		type BroadcastStickerPack
	} from '$lib/entities/broadcast';
	import BroadcastComposerAttachments from '$lib/features/broadcasts/ui/BroadcastComposerAttachments.svelte';
	import BroadcastEmojiPicker from '$lib/features/broadcasts/ui/BroadcastEmojiPicker.svelte';
	import { strings } from '$lib/shared/constants';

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

	const chatTextSegments = $derived(splitMentions(chatText, mentionPattern));
	const recentEmojis = $derived(recentEmojisFromSentBodies(recentEmojiBodies));
	let emojiOpen = $state(false);
	let emojiWrapEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		// The native scroll event fires before Svelte has rendered the updated mirror,
		// so its scrollHeight is still stale at that point. Re-sync after the DOM update.
		void chatText;
		if (chatInputEl && inputMirrorEl) inputMirrorEl.scrollTop = chatInputEl.scrollTop;
	});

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
		<div
			class="mb-2 rounded-lg border border-warning-500/30 bg-warning-500/10 px-2.5 py-2 text-[11px] text-warning-700 dark:text-warning-300"
			role="status"
		>
			{myMute.untilEnd || !myMute.expiresAt
				? strings.broadcasts.mutedGeneric
				: strings.broadcasts.mutedUntil(
						new Date(myMute.expiresAt).toLocaleTimeString('ru-RU', {
							hour: '2-digit',
							minute: '2-digit'
						})
					)}
		</div>
	{/if}
	{#if editing}
		<div
			class="mb-2 flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-[11px] text-primary"
			role="status"
		>
			<span class="flex min-w-0 items-center gap-1.5">
				<Pencil class="h-3.5 w-3.5 shrink-0" />
				<span class="truncate">Редактирование сообщения</span>
			</span>
			<button
				type="button"
				class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-primary/15"
				onclick={onCancelEdit}
				aria-label="Отменить редактирование"><X class="h-3.5 w-3.5" /></button
			>
		</div>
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
		<div bind:this={attachMenuEl} class="relative shrink-0">
			<button
				type="button"
				disabled={Boolean(myMute) || editing}
				class="flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
				onclick={() => (attachMenuOpen = !attachMenuOpen)}
				aria-label={strings.broadcasts.attachmentsAria}><Paperclip class="h-4 w-4" /></button
			>
			{#if attachMenuOpen}
				<div
					class="absolute bottom-full left-0 z-50 mb-2 w-44 overflow-hidden rounded-xl border border-border/60 bg-popover p-1 text-popover-foreground shadow-xl"
				>
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
						onclick={onOpenUserPicker}
						><Users class="h-3.5 w-3.5" /> {strings.broadcasts.mentionUserBtn}</button
					>
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
						onclick={onOpenIllustrationPicker}
						><ImageIcon class="h-3.5 w-3.5" /> {strings.broadcasts.attachIllustrationBtn}</button
					>
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
						onclick={onOpenMomentPicker}
						><ListMusic class="h-3.5 w-3.5" /> {strings.broadcasts.attachMomentBtn}</button
					>
				</div>
			{/if}
		</div>
		<button
			type="button"
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-input bg-transparent text-warning-500 transition hover:bg-warning-500/10"
			onclick={onOpenDonatePicker}
			aria-label={strings.broadcasts.donateAria}><Coins class="h-4 w-4" /></button
		>
		<div class="relative min-w-0 flex-1">
			<!-- prettier-ignore -->
			<div
				bind:this={inputMirrorEl}
				aria-hidden="true"
				class="pointer-events-none absolute inset-0 overflow-hidden rounded-md border border-transparent px-2.5 py-2 text-base leading-5 break-words whitespace-pre-wrap md:text-sm"
			>
				{#each chatTextSegments as segment, index (index)}{#if segment.mention}<span
							class="font-semibold text-info-400">{segment.text}</span
						>{:else}{segment.text}{/if}{/each}{#if chatText.endsWith('\n')}<br />{/if}</div>
			<Textarea
				bind:ref={chatInputEl}
				bind:value={chatText}
				rows={1}
				maxlength={maxLength}
				disabled={Boolean(myMute)}
				placeholder={editing
					? 'Изменить сообщение…'
					: myMute
						? strings.broadcasts.chatInputMutedPlaceholder
						: pendingLink
							? strings.broadcasts.chatInputAddTextPlaceholder
							: strings.broadcasts.chatInputPlaceholder}
				aria-label={strings.broadcasts.chatInputAria}
				class="relative max-h-36 min-h-9 resize-none [scrollbar-width:none] bg-transparent py-2 leading-5 text-transparent caret-foreground max-lg:landscape:max-h-24 dark:bg-transparent [&::-webkit-scrollbar]:hidden"
				oninput={onInput}
				onpaste={onPasteLink}
				onkeydown={onKeydown}
				onscroll={onSyncScroll}
			/>
		</div>
		<div bind:this={emojiWrapEl} class="relative shrink-0">
			<button
				type="button"
				disabled={Boolean(myMute)}
				class="flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
				onclick={toggleEmojiPicker}
				aria-label="Эмодзи"
				aria-expanded={emojiOpen || emojiPickerOpen}><Smile class="h-4 w-4" /></button
			>
			{#if emojiOpen}
				<div class="absolute right-0 bottom-full z-50 mb-2">
					<BroadcastEmojiPicker
						onPick={(emoji) => insertEmoji(emoji)}
						onClose={() => (emojiOpen = false)}
						{recentEmojis}
						{recentStickerIds}
						{recentGifIds}
						{stickerPacks}
						{gifPacks}
						{onSendSticker}
						{onSendGif}
					/>
				</div>
			{/if}
		</div>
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
	<div class="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
		<span>
			{#if !canManage && slowModeWaitSeconds > 0}
				{strings.broadcasts.slowModeWaitLabel(slowModeWaitSeconds)}
			{:else if !canManage && slowModeSeconds > 0}
				{strings.broadcasts.slowModeCounter(slowModeSeconds, chatText.length, maxLength)}
			{:else}
				{strings.broadcasts.charCounter(chatText.length, maxLength)}
			{/if}
		</span>
		{#if chatError}<span class="text-destructive" role="alert">{chatError}</span>{/if}
	</div>
	{#if showLinkHint}<p class="mt-1 text-[10px] text-destructive" role="alert">
			{strings.broadcasts.allowedLinksHint}
		</p>{/if}
</form>
