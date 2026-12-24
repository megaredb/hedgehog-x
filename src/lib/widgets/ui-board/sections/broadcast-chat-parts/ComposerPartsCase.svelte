<script lang="ts">
	import { MAX_CHAT_LENGTH } from '$lib/entities/broadcast';
	import ComposerAttachmentMenu from '$lib/features/broadcasts/ui/chat-parts/ComposerAttachmentMenu.svelte';
	import ComposerEditingNotice from '$lib/features/broadcasts/ui/chat-parts/ComposerEditingNotice.svelte';
	import ComposerIllustrationPreview from '$lib/features/broadcasts/ui/chat-parts/ComposerIllustrationPreview.svelte';
	import ComposerLinkPreview from '$lib/features/broadcasts/ui/chat-parts/ComposerLinkPreview.svelte';
	import ComposerMomentPreview from '$lib/features/broadcasts/ui/chat-parts/ComposerMomentPreview.svelte';
	import ComposerMuteNotice from '$lib/features/broadcasts/ui/chat-parts/ComposerMuteNotice.svelte';
	import ComposerReplyPreview from '$lib/features/broadcasts/ui/chat-parts/ComposerReplyPreview.svelte';
	import ComposerStatusBar from '$lib/features/broadcasts/ui/chat-parts/ComposerStatusBar.svelte';
	import ComposerTextarea from '$lib/features/broadcasts/ui/chat-parts/ComposerTextarea.svelte';
	import {
		ILLUSTRATIONS,
		MENTION_PATTERN,
		MOMENTS,
		MY_MUTE,
		SLOW_MODE_SECONDS,
		isIllustrationRevealed
	} from './fixtures';

	type ComposerPartState =
		| 'textarea'
		| 'attachment-menu'
		| 'mute'
		| 'editing'
		| 'status'
		| 'status-error'
		| 'status-slow'
		| 'reply'
		| 'link'
		| 'illustrations'
		| 'moments';

	let { variant }: { variant: ComposerPartState } = $props();

	let text = $state('Всем привет! @Аня, ты слушала главу 6? 😍');
	let menuOpen = $state(true);
</script>

<div class="w-[340px]" data-composer-part={variant}>
	{#if variant === 'textarea'}
		<div class="rounded-xl border border-border/50 bg-card/90 p-3 text-card-foreground">
			<ComposerTextarea
				bind:value={text}
				mentionPattern={MENTION_PATTERN}
				maxLength={MAX_CHAT_LENGTH}
				disabled={false}
				placeholder="Сообщение…"
				ariaLabel="Поле сообщения"
				onInput={() => {}}
				onPaste={() => {}}
				onKeydown={() => {}}
				onScroll={() => {}}
			/>
		</div>
	{:else if variant === 'attachment-menu'}
		<div
			class="flex h-44 w-64 items-end rounded-xl border border-border/50 bg-card/90 p-3 text-card-foreground"
		>
			<ComposerAttachmentMenu
				bind:open={menuOpen}
				disabled={false}
				onOpenUserPicker={() => {}}
				onOpenIllustrationPicker={() => {}}
				onOpenMomentPicker={() => {}}
			/>
		</div>
	{:else if variant === 'mute'}
		<ComposerMuteNotice myMute={MY_MUTE} />
	{:else if variant === 'editing'}
		<ComposerEditingNotice onCancelEdit={() => {}} />
	{:else if variant === 'status'}
		<ComposerStatusBar
			canManage={false}
			slowModeWaitSeconds={0}
			slowModeSeconds={0}
			chatTextLength={12}
			maxLength={MAX_CHAT_LENGTH}
			chatError={null}
			showLinkHint={false}
		/>
	{:else if variant === 'status-error'}
		<ComposerStatusBar
			canManage={false}
			slowModeWaitSeconds={0}
			slowModeSeconds={0}
			chatTextLength={12}
			maxLength={MAX_CHAT_LENGTH}
			chatError="Не удалось отправить сообщение"
			showLinkHint={false}
		/>
	{:else if variant === 'status-slow'}
		<ComposerStatusBar
			canManage={false}
			slowModeWaitSeconds={0}
			slowModeSeconds={SLOW_MODE_SECONDS}
			chatTextLength={12}
			maxLength={MAX_CHAT_LENGTH}
			chatError={null}
			showLinkHint={false}
		/>
	{:else if variant === 'reply'}
		<ComposerReplyPreview
			replyTo={{
				name: 'Марк',
				body: 'Добро пожаловать в эфир! Читаем главу 7 — «Тихий океан».'
			}}
			onClear={() => {}}
		/>
	{:else if variant === 'link'}
		<ComposerLinkPreview
			pendingLink="https://boosty.to/hedgehog"
			pendingPreview={{ image: '/img/overlord.webp' }}
			onRemove={() => {}}
		/>
	{:else if variant === 'illustrations'}
		<ComposerIllustrationPreview
			pendingIllustrations={ILLUSTRATIONS.slice(1, 3)}
			timingIllustrations={true}
			isRevealed={isIllustrationRevealed}
			onRemove={() => {}}
		/>
	{:else}
		<ComposerMomentPreview pendingMoments={[MOMENTS[0]]} onRemove={() => {}} />
	{/if}
</div>
