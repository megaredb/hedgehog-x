<script lang="ts">
	import {
		Check,
		ChevronDown,
		ChevronLeft,
		Copy,
		Pencil,
		Pin,
		PinOff,
		Reply,
		ShieldBan,
		Trash2
	} from '@lucide/svelte';
	import type { BroadcastChatRowMessage } from '$lib/entities/broadcast';
	import type { MuteDurationMinutes } from '$lib/entities/chat';
	import { strings } from '$lib/shared/constants';

	type MenuView = 'main' | 'react' | 'mute' | 'delete' | 'confirmPurge';

	interface Props {
		open?: boolean;
		view?: MenuView;
		x?: number;
		y?: number;
		message: BroadcastChatRowMessage;
		isPinned: boolean;
		canReact: boolean;
		canInteract: boolean;
		canEditOwn: boolean;
		canDeleteOwn: boolean;
		canModerateChat: boolean;
		canMuteAuthor: boolean;
		isAuthorMuted: boolean;
		readOnly: boolean;
		reactionEmojis: string[];
		quickReactionEmojis: string[];
		orderedReactionEmojis: string[];
		sentTimeFullLabel: string;
		programTimeLabel: string | null;
		chapterTimeLabel: string | null;
		onReact: (id: string, emoji: string) => void;
		onReply: (message: BroadcastChatRowMessage) => void;
		onDelete: (id: string) => void;
		onStartEditMessage?: (message: BroadcastChatRowMessage) => void;
		onPin?: (messageId: string | null) => void;
		onPurgeUser?: (userId: string, name: string) => void | Promise<boolean>;
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onUnmuteUser?: (userId: string) => void;
		onSelectMessage?: (id: string) => void;
	}

	let {
		open = $bindable(false),
		view = $bindable('main'),
		x = $bindable(0),
		y = $bindable(0),
		message,
		isPinned,
		canReact,
		canInteract,
		canEditOwn,
		canDeleteOwn,
		canModerateChat,
		canMuteAuthor,
		isAuthorMuted,
		readOnly,
		reactionEmojis,
		quickReactionEmojis,
		orderedReactionEmojis,
		sentTimeFullLabel,
		programTimeLabel,
		chapterTimeLabel,
		onReact,
		onReply,
		onDelete,
		onStartEditMessage,
		onPin,
		onPurgeUser,
		onMuteUser,
		onUnmuteUser,
		onSelectMessage
	}: Props = $props();

	let menuEl = $state<HTMLDivElement | null>(null);

	function bodyPortal(node: HTMLElement) {
		if (typeof document === 'undefined') return;
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	async function copyMessage() {
		open = false;
		try {
			if (navigator.clipboard) await navigator.clipboard.writeText(message.body);
		} catch {
			// Clipboard is best-effort.
		}
	}

	$effect(() => {
		if (!open || !menuEl || typeof window === 'undefined') return;
		const rect = menuEl.getBoundingClientRect();
		if (rect.right > window.innerWidth - 8) {
			x = Math.max(8, window.innerWidth - rect.width - 8);
		}
		if (rect.bottom > window.innerHeight - 8) {
			y = Math.max(8, window.innerHeight - rect.height - 8);
		}
	});

	$effect(() => {
		if (!open || typeof window === 'undefined') return;
		const onDown = (event: PointerEvent) => {
			if (menuEl && !menuEl.contains(event.target as Node)) open = false;
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') open = false;
		};
		window.addEventListener('pointerdown', onDown, true);
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('pointerdown', onDown, true);
			window.removeEventListener('keydown', onKey);
		};
	});
</script>

{#if open}
	<div
		use:bodyPortal
		bind:this={menuEl}
		role="menu"
		data-menu-view={view}
		aria-label={strings.broadcasts.messageActionsAria}
		class="fixed z-[200] max-h-[min(75vh,28rem)] w-64 overflow-y-auto rounded-xl border border-border/70 bg-popover p-1 text-popover-foreground shadow-2xl"
		style="left: {x}px; top: {y}px"
	>
		{#if view === 'react'}
			<div
				class="flex items-center justify-between px-2 pt-1 pb-1.5 text-[10px] font-semibold text-muted-foreground"
			>
				<span>Все реакции</span>
				<button
					type="button"
					class="flex h-6 w-6 items-center justify-center rounded-full hover:bg-muted"
					onclick={() => (view = 'main')}
					aria-label={strings.broadcasts.chatReactionsBack}
					><ChevronLeft class="h-3.5 w-3.5" /></button
				>
			</div>
			<div class="grid grid-cols-6 gap-1 px-1 pb-1" data-slot="all-reactions">
				{#each orderedReactionEmojis as emoji (emoji)}
					<button
						type="button"
						class="inline-flex h-8 w-8 items-center justify-center rounded-full text-base transition {message.myReaction ===
						emoji
							? 'bg-primary/20 text-primary'
							: 'hover:bg-muted'}"
						onclick={() => {
							open = false;
							onReact(message.id, emoji);
						}}
						aria-label={strings.broadcasts.reactionAria(emoji)}
						aria-pressed={message.myReaction === emoji}>{emoji}</button
					>
				{/each}
			</div>
		{:else if view === 'mute' && canModerateChat}
			{@const targetId = message.userId ?? ''}
			<div class="px-2 pt-1 pb-1.5 text-[10px] font-semibold text-muted-foreground">
				{strings.broadcasts.chatMuteChooseTitle}
			</div>
			{#if isAuthorMuted && onUnmuteUser}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-success-700 transition hover:bg-muted dark:text-success-300"
					onclick={() => {
						open = false;
						onUnmuteUser(targetId);
					}}>{strings.broadcasts.unmuteBtn}</button
				>
			{/if}
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => {
					open = false;
					onMuteUser?.(targetId, 5, message.name);
				}}><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.mute5Min}</button
			>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => {
					open = false;
					onMuteUser?.(targetId, 15, message.name);
				}}><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.mute15Min}</button
			>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => {
					open = false;
					onMuteUser?.(targetId, null, message.name);
				}}><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.muteUntilEndOfBroadcast}</button
			>
			<div class="my-1 border-t border-border/50"></div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground transition hover:bg-muted"
				onclick={() => (view = 'main')}
				><ChevronLeft class="h-3.5 w-3.5" /> {strings.broadcasts.chatBack}</button
			>
		{:else if view === 'delete' && (canModerateChat || canDeleteOwn)}
			<div class="px-2 pt-1 pb-1.5 text-[10px] font-semibold text-muted-foreground">
				{strings.broadcasts.chatDeleteChooseTitle}
			</div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
				onclick={() => {
					open = false;
					onDelete(message.id);
				}}><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.chatDeleteSelectedOption}</button
			>
			{#if canModerateChat && canMuteAuthor && onPurgeUser}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
					onclick={() => (view = 'confirmPurge')}
					><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.chatDeleteAllOption}</button
				>
			{/if}
			<div class="my-1 border-t border-border/50"></div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground transition hover:bg-muted"
				onclick={() => (view = 'main')}
				><ChevronLeft class="h-3.5 w-3.5" /> {strings.broadcasts.chatBack}</button
			>
		{:else if view === 'confirmPurge' && canModerateChat}
			<div class="px-2 pt-1 pb-2">
				<p class="text-xs font-semibold">{strings.broadcasts.chatDeleteAllConfirmTitle}</p>
				<p class="mt-1 text-[11px] leading-snug text-muted-foreground">
					{strings.broadcasts.chatDeleteAllConfirmBody(message.name)}
				</p>
			</div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
				onclick={async () => {
					await onPurgeUser?.(message.userId ?? '', message.name);
					open = false;
				}}><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.purgeUserConfirm}</button
			>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => (view = 'delete')}
				><ChevronLeft class="h-3.5 w-3.5" /> {strings.broadcasts.chatCancel}</button
			>
		{:else}
			{#if canReact}
				<div
					class="mb-1 flex items-center justify-between gap-0.5 border-b border-border/50 px-0.5 pt-0.5 pb-1.5"
					data-slot="quick-reactions"
				>
					{#each quickReactionEmojis as emoji (emoji)}
						<button
							type="button"
							class="inline-flex h-7 min-w-7 items-center justify-center rounded-full text-base transition {message.myReaction ===
							emoji
								? 'bg-primary/20 text-primary'
								: 'hover:bg-muted'}"
							onclick={() => {
								open = false;
								onReact(message.id, emoji);
							}}
							aria-label={strings.broadcasts.reactionAria(emoji)}
							aria-pressed={message.myReaction === emoji}>{emoji}</button
						>
					{/each}
					{#if reactionEmojis.length > quickReactionEmojis.length}
						<button
							type="button"
							class="inline-flex h-7 w-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
							onclick={() => (view = 'react')}
							aria-label={strings.broadcasts.chatReactionsMore}
							><ChevronDown class="h-4 w-4" /></button
						>
					{/if}
				</div>
			{/if}
			{#if canInteract}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						open = false;
						onReply(message);
					}}><Reply class="h-3.5 w-3.5" /> {strings.broadcasts.replyBtn}</button
				>
			{/if}
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => void copyMessage()}><Copy class="h-3.5 w-3.5" /> Копировать текст</button
			>
			{#if canEditOwn}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						open = false;
						onStartEditMessage?.(message);
					}}><Pencil class="h-3.5 w-3.5" /> Редактировать</button
				>
			{/if}
			{#if canModerateChat && onPin}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						open = false;
						onPin(isPinned ? null : message.id);
					}}
					>{#if isPinned}<PinOff class="h-3.5 w-3.5" />{:else}<Pin class="h-3.5 w-3.5" />{/if}
					{isPinned ? strings.broadcasts.unpinAria : strings.broadcasts.pinMessageTitle}</button
				>
			{/if}
			{#if !readOnly && onSelectMessage}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						open = false;
						onSelectMessage?.(message.id);
					}}><Check class="h-3.5 w-3.5" /> {strings.broadcasts.chatActionSelect}</button
				>
			{/if}
			{#if canModerateChat && canMuteAuthor && (onMuteUser || onUnmuteUser)}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => (view = 'mute')}
					><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.chatActionMute}</button
				>
			{/if}
			{#if canModerateChat || canDeleteOwn}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
					onclick={() => (view = 'delete')}
					><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.chatActionDelete}</button
				>
			{/if}
			<div class="mt-1 border-t border-border/50 px-2 py-1.5 text-[10px] text-muted-foreground">
				<div class="flex items-center justify-between gap-2">
					<span>Отправлено</span>
					<span class="font-mono tabular-nums">{sentTimeFullLabel}</span>
				</div>
				<div class="mt-0.5 flex items-center justify-between gap-2">
					<span>В эфире</span>
					<span class="font-mono tabular-nums">{programTimeLabel ?? '—'}</span>
				</div>
				<div class="mt-0.5 flex items-center justify-between gap-2">
					<span>В главе</span>
					<span class="font-mono tabular-nums">{chapterTimeLabel ?? '—'}</span>
				</div>
			</div>
		{/if}
	</div>
{/if}
