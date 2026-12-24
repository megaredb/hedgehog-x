<script lang="ts">
	import BroadcastChatComposer from '$lib/features/broadcasts/ui/BroadcastChatComposer.svelte';
	import { MAX_CHAT_LENGTH } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import {
		COMPOSER_HANDLERS,
		GIF_PACKS,
		ILLUSTRATIONS,
		MENTION_PATTERN,
		MOMENTS,
		MY_MUTE,
		MY_MUTE_UNTIL_END,
		RECENT_EMOJI_BODIES,
		SLOW_MODE_SECONDS,
		SLOW_WAIT_SECONDS,
		STICKER_PACKS,
		isIllustrationRevealed
	} from './fixtures';

	type ComposerState =
		| 'default'
		| 'typing'
		| 'attachments'
		| 'slow-mode'
		| 'slow-wait'
		| 'muted'
		| 'muted-until-end'
		| 'sending'
		| 'error'
		| 'link-hint'
		| 'editing'
		| 'owner'
		| 'attach-menu';

	let { state }: { state: ComposerState } = $props();

	const chatText = $derived.by(() => {
		switch (state) {
			case 'typing':
				return 'Всем привет! @Аня, ты слушала главу 6? 😍';
			case 'attachments':
				return 'Смотрите, какой маяк на скале!';
			case 'sending':
				return 'Отправляю сообщение…';
			case 'error':
				return 'Не отправляется';
			case 'link-hint':
				return 'Ссылка: https://example.com';
			case 'editing':
				return 'Исправленное сообщение';
			case 'owner':
				return 'Новое сообщение в эфире';
			case 'slow-mode':
			case 'slow-wait':
				return 'Привет из медленного режима';
			default:
				return '';
		}
	});
	const hasAttachments = $derived(state === 'attachments');
	const myMute = $derived(
		state === 'muted' ? MY_MUTE : state === 'muted-until-end' ? MY_MUTE_UNTIL_END : null
	);
	const hasSlowMode = $derived(state === 'slow-mode' || state === 'slow-wait' || state === 'owner');
	const slowModeWaitSeconds = $derived(
		state === 'slow-wait' || state === 'owner' ? SLOW_WAIT_SECONDS : 0
	);
</script>

<div
	class="w-[440px] rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm {state ===
	'attach-menu'
		? 'pt-36'
		: ''}"
	data-composer-state={state}
>
	<BroadcastChatComposer
		{...COMPOSER_HANDLERS}
		{chatText}
		mentionPattern={MENTION_PATTERN}
		maxLength={MAX_CHAT_LENGTH}
		sending={state === 'sending'}
		chatError={state === 'error' ? strings.broadcasts.chatSendFailed : null}
		showLinkHint={state === 'link-hint'}
		pendingLink={hasAttachments ? 'https://boosty.to/hedgehog' : null}
		pendingPreview={hasAttachments ? { image: '/img/overlord.webp' } : null}
		pendingIllustrations={hasAttachments ? [ILLUSTRATIONS[1], ILLUSTRATIONS[3]] : []}
		pendingMoments={hasAttachments ? [MOMENTS[0]] : []}
		replyTo={hasAttachments
			? {
					name: 'Марк',
					body: 'Добро пожаловать в эфир! Читаем главу 7 — «Тихий океан».'
				}
			: null}
		timingIllustrations={true}
		isRevealed={isIllustrationRevealed}
		{myMute}
		slowModeSeconds={hasSlowMode ? SLOW_MODE_SECONDS : 0}
		{slowModeWaitSeconds}
		canManage={state === 'owner'}
		attachMenuOpen={state === 'attach-menu'}
		recentEmojiBodies={RECENT_EMOJI_BODIES}
		recentStickerIds={[]}
		recentGifIds={[]}
		stickerPacks={STICKER_PACKS}
		gifPacks={GIF_PACKS}
		editing={state === 'editing'}
	/>
</div>
