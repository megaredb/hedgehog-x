<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import ChatListCase from './broadcast-chat-parts/ChatListCase.svelte';
	import MessageRowCase from './broadcast-chat-parts/MessageRowCase.svelte';
	import ComposerCase from './broadcast-chat-parts/ComposerCase.svelte';
	import AttachmentsCase from './broadcast-chat-parts/AttachmentsCase.svelte';
	import BookmarksPanelCase from './broadcast-chat-parts/BookmarksPanelCase.svelte';
	import InfoPanelCase from './broadcast-chat-parts/InfoPanelCase.svelte';
	import OwnerActionsCase from './broadcast-chat-parts/OwnerActionsCase.svelte';
	import ChatListPartsCase from './broadcast-chat-parts/ChatListPartsCase.svelte';
	import ComposerPartsCase from './broadcast-chat-parts/ComposerPartsCase.svelte';
	import EmojiPickerPartsCase from './broadcast-chat-parts/EmojiPickerPartsCase.svelte';
	import MessageRowMenuCase from './broadcast-chat-parts/MessageRowMenuCase.svelte';
	import MessageRowPartsCase from './broadcast-chat-parts/MessageRowPartsCase.svelte';
	import BroadcastMentionPicker from '$lib/features/broadcasts/ui/BroadcastMentionPicker.svelte';
	import BroadcastEmojiPicker from '$lib/features/broadcasts/ui/BroadcastEmojiPicker.svelte';
	import BroadcastIllustrationPicker from '$lib/features/broadcasts/ui/BroadcastIllustrationPicker.svelte';
	import BroadcastIllustrationGrid from '$lib/features/broadcasts/ui/BroadcastIllustrationGrid.svelte';
	import BroadcastMomentPicker from '$lib/features/broadcasts/ui/BroadcastMomentPicker.svelte';
	import BroadcastStickerMedia from '$lib/features/broadcasts/ui/BroadcastStickerMedia.svelte';
	import SelectionCheckbox from '$lib/features/broadcasts/ui/SelectionCheckbox.svelte';
	import {
		GIF_PACKS,
		ILLUSTRATIONS,
		MENTION_PARTICIPANTS,
		MOMENTS,
		RECENT_EMOJIS,
		STICKER_PACKS,
		isIllustrationRevealed
	} from './broadcast-chat-parts/fixtures';

	let mentionIndex = $state(1);
	let pickedIllustrationIds = $state<string[]>(['illus-2', 'illus-3']);
	let pickedMomentKeys = $state<string[]>([MOMENTS[0].key]);

	function toggleIllustration(id: string) {
		pickedIllustrationIds = pickedIllustrationIds.includes(id)
			? pickedIllustrationIds.filter((item) => item !== id)
			: [...pickedIllustrationIds, id];
	}

	function toggleMoment(key: string) {
		pickedMomentKeys = pickedMomentKeys.includes(key)
			? pickedMomentKeys.filter((item) => item !== key)
			: [...pickedMomentKeys, key];
	}
</script>

<BoardSection
	id="level-broadcast-chat"
	index="11"
	title="broadcast chat — чат, композер, пикеры"
	subtitle="Реальные компоненты чата трансляции: лента сообщений, строка сообщения, композер с вложениями, пикеры упоминаний/эмодзи/иллюстраций/моментов, сетка иллюстраций, панель закладок, инфо-панель ведущего, owner-действия и чекбокс выбора. Данные и обработчики — демонстрационные: сеть, аудио и Dexie не задействованы."
>
	<p class="ub-small bc-note">
		Все сообщения, участники, иллюстрации, моменты, стикеры и закладки — mock-данные из
		<code>broadcast-chat-parts/fixtures.ts</code>; обработчики — no-op. Композер не отправляет формы
		(<code>onsubmit</code> с <code>preventDefault</code>), а owner-формы обёрнуты в
		<code>inert</code>. Живые состояния (live/replay, slow mode, mute, sending/error, pinned,
		selectionMode, пустые списки) получены реальными пропсами компонентов, а не копией разметки.
	</p>

	<!-- 1. Лента чата -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastChatList.svelte · BroadcastMessageRow.svelte · src/lib/features/chat/ui/ChatPinnedBanner.svelte"
		provenance="mock"
		note="8 состояний ленты: live+pin, replay (published, read-only), empty, scheduled chat closed (за час), notice+highlight, owner moderation, muted viewer, loading older. Данные сообщений — mock; kind/chatOpen/myMute/canModerateChat — реальные пропсы."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="live · pinned" provenance="real">
				<ChatListCase state="live" />
			</StateCell>
			<StateCell state="replay · read-only" provenance="real">
				<ChatListCase state="replay" />
			</StateCell>
			<StateCell state="owner · moderation" provenance="real">
				<ChatListCase state="owner" />
			</StateCell>
			<StateCell state="muted viewer" provenance="real">
				<ChatListCase state="muted" />
			</StateCell>
			<StateCell state="notice · highlighted" provenance="real">
				<ChatListCase state="notice" />
			</StateCell>
			<StateCell state="loading older" provenance="real">
				<ChatListCase state="loading-older" />
			</StateCell>
			<StateCell state="empty" provenance="real">
				<ChatListCase state="empty" />
			</StateCell>
			<StateCell state="scheduled · chat closed" provenance="real">
				<ChatListCase state="scheduled-closed" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 2. Строка сообщения -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastMessageRow.svelte"
		provenance="mock"
		note="Одна строка в 11 состояниях: reply, reactions/myReaction, tagged illustration, tagged moment + edited, sticker (BroadcastStickerMedia webp), emoji-only, own (edit/delete), moderation (muted badge), selectionMode+selected, replay (recorded timing). Контекстное меню — portal в body, открывается кликом по ⋯."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="default" provenance="real">
				<MessageRowCase state="default" />
			</StateCell>
			<StateCell state="reply" provenance="real">
				<MessageRowCase state="reply" />
			</StateCell>
			<StateCell state="reactions · myReaction" provenance="real">
				<MessageRowCase state="reactions" />
			</StateCell>
			<StateCell state="tagged illustration" provenance="real">
				<MessageRowCase state="illustration" />
			</StateCell>
			<StateCell state="tagged moment · edited" provenance="real">
				<MessageRowCase state="moment" />
			</StateCell>
			<StateCell state="sticker" provenance="real">
				<MessageRowCase state="sticker" />
			</StateCell>
			<StateCell state="emoji-only" provenance="real">
				<MessageRowCase state="emoji-only" />
			</StateCell>
			<StateCell state="own · edit/delete" provenance="real">
				<MessageRowCase state="own" />
			</StateCell>
			<StateCell state="moderation · muted author" provenance="real">
				<MessageRowCase state="moderation" />
			</StateCell>
			<StateCell state="selectionMode · selected" provenance="real">
				<MessageRowCase state="selected" />
			</StateCell>
			<StateCell state="replay · recorded timing" provenance="real">
				<MessageRowCase state="replay" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 3. Композер -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastChatComposer.svelte → BroadcastComposerAttachments.svelte · BroadcastEmojiPicker.svelte"
		provenance="mock"
		note="13 состояний композера: default, typing с @mention, attachments, attach-menu, slow mode (счётчик), slow mode wait (кнопка disabled), muted (до времени), muted untilEnd, sending, error, link hint, editing, owner (canManage обходит wait). Реальные пропсы; ввод локальный, сабмит отменён."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="default" provenance="real">
				<ComposerCase state="default" />
			</StateCell>
			<StateCell state="typing · @mention" provenance="real">
				<ComposerCase state="typing" />
			</StateCell>
			<StateCell state="attachments" provenance="real">
				<ComposerCase state="attachments" />
			</StateCell>
			<StateCell state="attach menu open" provenance="real">
				<ComposerCase state="attach-menu" />
			</StateCell>
			<StateCell state="slow mode · counter" provenance="real">
				<ComposerCase state="slow-mode" />
			</StateCell>
			<StateCell state="slow mode · wait" provenance="real">
				<ComposerCase state="slow-wait" />
			</StateCell>
			<StateCell state="muted · until time" provenance="real">
				<ComposerCase state="muted" />
			</StateCell>
			<StateCell state="muted · until end" provenance="real">
				<ComposerCase state="muted-until-end" />
			</StateCell>
			<StateCell state="sending" provenance="real">
				<ComposerCase state="sending" />
			</StateCell>
			<StateCell state="error" provenance="real">
				<ComposerCase state="error" />
			</StateCell>
			<StateCell state="link hint" provenance="real">
				<ComposerCase state="link-hint" />
			</StateCell>
			<StateCell state="editing" provenance="real">
				<ComposerCase state="editing" />
			</StateCell>
			<StateCell state="owner · canManage" provenance="real">
				<ComposerCase state="owner" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 4. Вложения композера -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastComposerAttachments.svelte"
		provenance="mock"
		note="Отдельно от композера: reply-превью, pending link с OG-картинкой, pending illustrations с blur по spoiler-таймингу, pending moments. Кнопки удаления — no-op."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="reply" provenance="real">
				<AttachmentsCase kind="reply" />
			</StateCell>
			<StateCell state="link + preview" provenance="real">
				<AttachmentsCase kind="link" />
			</StateCell>
			<StateCell state="illustrations · spoilers" provenance="real">
				<AttachmentsCase kind="illustrations" />
			</StateCell>
			<StateCell state="moments" provenance="real">
				<AttachmentsCase kind="moments" />
			</StateCell>
			<StateCell state="mixed" provenance="real">
				<AttachmentsCase kind="mixed" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 5. Пикер упоминаний -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastMentionPicker.svelte"
		provenance="mock"
		note="participants/activeIndex — реальные пропсы; hover меняет activeIndex. Пустой список показывает usersNotFound."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="users · active index" provenance="real">
				<div
					class="flex h-[236px] w-[420px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastMentionPicker
						participants={MENTION_PARTICIPANTS}
						activeIndex={mentionIndex}
						onHover={(index) => (mentionIndex = index)}
						onSelect={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="empty" provenance="real">
				<div
					class="flex h-[170px] w-[420px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastMentionPicker
						participants={[]}
						activeIndex={0}
						onHover={() => {}}
						onSelect={() => {}}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 6. Пикер эмодзи -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastEmojiPicker.svelte → BroadcastStickerMedia.svelte · TgsSticker.svelte"
		provenance="mock"
		note="inline-режим (панель чата) и popover-режим (w-80). Вкладки эмодзи/стикеры/GIF переключаются вручную; паки — mock webp. Выбор вкладки запоминается в localStorage."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="inline · emoji tab" provenance="real">
				<div
					class="flex h-[480px] w-[420px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastEmojiPicker
						inline
						recentEmojis={RECENT_EMOJIS}
						stickerPacks={STICKER_PACKS}
						gifPacks={GIF_PACKS}
						onPick={() => {}}
						onClose={() => {}}
						onSendSticker={() => {}}
						onSendGif={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="popover · emoji tab" provenance="real">
				<BroadcastEmojiPicker
					recentEmojis={RECENT_EMOJIS}
					stickerPacks={STICKER_PACKS}
					gifPacks={GIF_PACKS}
					onPick={() => {}}
					onClose={() => {}}
					onSendSticker={() => {}}
					onSendGif={() => {}}
				/>
			</StateCell>
		</div>
	</Specimen>

	<!-- 7. Пикер иллюстраций -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastIllustrationPicker.svelte"
		provenance="mock"
		note="selectedIds интерактивны в первом состоянии (клик по карточке), confirm/cancel — no-op. timingIllustrations=true и isRevealed по programTimeSeconds: непоказанные карточки размыты (ил. 4)."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="selected · spoilers" provenance="real">
				<div
					class="flex h-[440px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastIllustrationPicker
						images={ILLUSTRATIONS}
						selectedIds={pickedIllustrationIds}
						timingIllustrations={true}
						isRevealed={isIllustrationRevealed}
						onCancel={() => {}}
						onConfirm={() => {}}
						onToggle={toggleIllustration}
					/>
				</div>
			</StateCell>
			<StateCell state="none · revealed" provenance="real">
				<div
					class="flex h-[440px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastIllustrationPicker
						images={ILLUSTRATIONS}
						selectedIds={[]}
						timingIllustrations={false}
						isRevealed={isIllustrationRevealed}
						onCancel={() => {}}
						onConfirm={() => {}}
						onToggle={() => {}}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 8. Пикер моментов -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastMomentPicker.svelte"
		provenance="mock"
		note="selected — интерактивный выбор кликом; none — кнопка «Готово» disabled; empty — пустой список моментов."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="selected" provenance="real">
				<div
					class="flex h-[330px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastMomentPicker
						moments={MOMENTS}
						selectedKeys={pickedMomentKeys}
						onCancel={() => {}}
						onConfirm={() => {}}
						onToggle={toggleMoment}
					/>
				</div>
			</StateCell>
			<StateCell state="none" provenance="real">
				<div
					class="flex h-[330px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastMomentPicker
						moments={MOMENTS}
						selectedKeys={[]}
						onCancel={() => {}}
						onConfirm={() => {}}
						onToggle={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="empty" provenance="real">
				<div
					class="flex h-[200px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastMomentPicker
						moments={[]}
						selectedKeys={[]}
						onCancel={() => {}}
						onConfirm={() => {}}
						onToggle={() => {}}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 9. Сетка иллюстраций -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastIllustrationGrid.svelte"
		provenance="mock"
		note="layout=mobile показывает mobile-панель, layout=landscape — боковую; оба прячутся на широком viewport через lg:hidden / max-lg:landscape:flex, поэтому board-обёртка bc-force-block возвращает display:flex для показа. Свитч spoilers и клик по карточке — no-op."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="mobile · spoilers on" provenance="real">
				<div class="bc-force-block flex h-[520px] w-[440px] flex-col">
					<BroadcastIllustrationGrid
						layout="mobile"
						images={ILLUSTRATIONS}
						timingIllustrations={true}
						isRevealed={isIllustrationRevealed}
						onToggleTiming={() => {}}
						onSelect={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="mobile · revealed" provenance="real">
				<div class="bc-force-block flex h-[520px] w-[440px] flex-col">
					<BroadcastIllustrationGrid
						layout="mobile"
						images={ILLUSTRATIONS}
						timingIllustrations={false}
						isRevealed={isIllustrationRevealed}
						onToggleTiming={() => {}}
						onSelect={() => {}}
					/>
				</div>
			</StateCell>
			<StateCell state="landscape · spoilers on" provenance="real">
				<div
					class="bc-force-block flex h-[520px] w-[440px] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
				>
					<BroadcastIllustrationGrid
						layout="landscape"
						images={ILLUSTRATIONS}
						timingIllustrations={true}
						isRevealed={isIllustrationRevealed}
						onToggleTiming={() => {}}
						onSelect={() => {}}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 10. Медиа стикера -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastStickerMedia.svelte → TgsSticker.svelte"
		provenance="real"
		note="webp/webm — реальные компоненты с локальными ассетами; tgs — настоящий gzip-Lottie из /sticker-demo.tgs, рендерится через TgsSticker."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="webp" provenance="real">
				<div
					class="flex h-36 w-36 items-center justify-center rounded-xl border border-border/50 bg-muted/30"
				>
					<BroadcastStickerMedia
						mediaUrl="/img/overlord.webp"
						mediaType="webp"
						alt="Стикер «Маяк»"
					/>
				</div>
			</StateCell>
			<StateCell state="webm" provenance="real">
				<div
					class="flex h-36 w-36 items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-muted/30"
				>
					<BroadcastStickerMedia
						mediaUrl="/video/mushoku_tensei.webm"
						mediaType="webm"
						alt="Видео-стикер"
					/>
				</div>
			</StateCell>
			<StateCell state="tgs · анимированный стикер" provenance="real">
				<div
					class="relative flex h-36 w-36 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/30"
				>
					<BroadcastStickerMedia
						mediaUrl="/sticker-demo.tgs"
						mediaType="tgs"
						alt="TGS-стикер (демо-анимация)"
					/>
					<span class="text-[10px] text-muted-foreground">gzip-Lottie · /sticker-demo.tgs</span>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 11. SelectionCheckbox -->
	<Specimen
		file="src/lib/features/broadcasts/ui/SelectionCheckbox.svelte"
		provenance="mock"
		note="Настоящий input[type=checkbox]: checked, indeterminate (DOM-свойство через $effect), disabled; строка-подпись — board-обвязка."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="unchecked" provenance="real">
				<div
					class="flex items-center gap-2 rounded-xl border border-border/50 bg-card/90 px-3 py-2 text-xs text-card-foreground"
				>
					<SelectionCheckbox
						checked={false}
						ariaLabel="Выбрать «Глава 7. Тихий океан»"
						onchange={() => {}}
					/>
					Глава 7. Тихий океан
				</div>
			</StateCell>
			<StateCell state="checked" provenance="real">
				<div
					class="flex items-center gap-2 rounded-xl border border-border/50 bg-card/90 px-3 py-2 text-xs text-card-foreground"
				>
					<SelectionCheckbox
						checked={true}
						ariaLabel="Выбрать «Глава 7. Тихий океан»"
						onchange={() => {}}
					/>
					Глава 7. Тихий океан
				</div>
			</StateCell>
			<StateCell state="indeterminate" provenance="real">
				<div
					class="flex items-center gap-2 rounded-xl border border-border/50 bg-card/90 px-3 py-2 text-xs text-card-foreground"
				>
					<SelectionCheckbox
						checked={false}
						indeterminate={true}
						ariaLabel="Выбрать все главы"
						onchange={() => {}}
					/>
					Выбрать все главы
				</div>
			</StateCell>
			<StateCell state="disabled" provenance="real">
				<div
					class="flex items-center gap-2 rounded-xl border border-border/50 bg-card/90 px-3 py-2 text-xs text-card-foreground opacity-70"
				>
					<SelectionCheckbox
						checked={false}
						disabled={true}
						ariaLabel="Выбрать «Глава 8. Обратный путь»"
						onchange={() => {}}
					/>
					Глава 8. Обратный путь
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 12. Закладки -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastBookmarksPanel.svelte"
		provenance="mock"
		note="Панель только для ведущего. className=flex! возвращает видимость на широком viewport (в production корень hidden и показывается через className-табы). Закладки mock; sharedClipFor: public/hidden-бейджи, статус, empty."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="bookmarks · clips" provenance="real">
				<BookmarksPanelCase state="default" />
			</StateCell>
			<StateCell state="status message" provenance="real">
				<BookmarksPanelCase state="status" />
			</StateCell>
			<StateCell state="empty" provenance="real">
				<BookmarksPanelCase state="empty" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 13. Инфо-панель ведущего -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastInfoPanel.svelte"
		provenance="mock"
		note="Owner controls: live — chat switch, slow mode 10 c, muted users с unmute, участники с mute-меню, end broadcast; scheduled — autoStart; published — replay-переключатели. className=flex! нужен из-за hidden-корня."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="live · owner controls" provenance="real">
				<InfoPanelCase state="live-owner" />
			</StateCell>
			<StateCell state="scheduled · autoStart" provenance="real">
				<InfoPanelCase state="scheduled-owner" />
			</StateCell>
			<StateCell state="published · replay switches" provenance="real">
				<InfoPanelCase state="published-viewer" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 14. Owner actions -->
	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastOwnerActions.svelte"
		provenance="mock"
		note="Реальные формы start/end/edit/delete в board не отправляются: обёрнуты в inert (POST ушёл бы на ?/startBroadcast / ?/endBroadcast / ?/deleteBroadcast). ConfirmModal для end — открывается только кликом в production."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="scheduled" provenance="mock">
				<OwnerActionsCase state="scheduled" />
			</StateCell>
			<StateCell state="live" provenance="mock">
				<OwnerActionsCase state="live" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 15. Извлечённые части строки сообщения -->
	<Specimen
		file="src/lib/features/broadcasts/ui/chat-parts/MessageRowHeader.svelte · MessageRowReplyPreview.svelte · MessageRowContent.svelte · MessageRowTaggedImages.svelte · MessageRowTaggedMoments.svelte · MessageRowLinkPreview.svelte · MessageRowReactions.svelte"
		provenance="mock"
		note="Части, на которые разложен BroadcastMessageRow: шапка автора (роль/мут/изменено), reply-превью, текст с @mention, emoji-only, стикер, сетка иллюстраций (обычная и spoiler), момент, link-карточка с OG-картинкой и строкой закладки, реакции. Все компоненты настоящие; данные — mock из fixtures, клики — no-op."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="header · admin" provenance="real">
				<MessageRowPartsCase part="header" />
			</StateCell>
			<StateCell state="header · edited + muted" provenance="real">
				<MessageRowPartsCase part="header-muted" />
			</StateCell>
			<StateCell state="reply preview" provenance="real">
				<MessageRowPartsCase part="reply" />
			</StateCell>
			<StateCell state="content · @mention" provenance="real">
				<MessageRowPartsCase part="content" />
			</StateCell>
			<StateCell state="content · emoji-only" provenance="real">
				<MessageRowPartsCase part="content-emoji" />
			</StateCell>
			<StateCell state="content · sticker" provenance="real">
				<MessageRowPartsCase part="content-sticker" />
			</StateCell>
			<StateCell state="tagged images" provenance="real">
				<MessageRowPartsCase part="images" />
			</StateCell>
			<StateCell state="tagged images · spoiler" provenance="real">
				<MessageRowPartsCase part="images-spoiler" />
			</StateCell>
			<StateCell state="tagged moments" provenance="real">
				<MessageRowPartsCase part="moments" />
			</StateCell>
			<StateCell state="link preview · bookmark" provenance="real">
				<MessageRowPartsCase part="link" />
			</StateCell>
			<StateCell state="reactions · myReaction" provenance="real">
				<MessageRowPartsCase part="reactions" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 16. Контекстное меню строки -->
	<Specimen
		file="src/lib/features/broadcasts/ui/chat-parts/MessageRowContextMenu.svelte"
		provenance="mock"
		note="Портальное контекстное меню действий, вынесенное из BroadcastMessageRow: main (свой message — ответ/копия/редактирование/закрепление/выбор/мут/удаление + времена), все реакции, выбор мута, удаление и подтверждение purge. Состояния открываются кнопкой; позиция считается от кнопки, clamp — из компонента; клик вне или Escape закрывает."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="menu · main (own)" provenance="real">
				<MessageRowMenuCase variant="main" />
			</StateCell>
			<StateCell state="menu · all reactions" provenance="real">
				<MessageRowMenuCase variant="react" />
			</StateCell>
			<StateCell state="menu · mute" provenance="real">
				<MessageRowMenuCase variant="mute" />
			</StateCell>
			<StateCell state="menu · delete" provenance="real">
				<MessageRowMenuCase variant="delete" />
			</StateCell>
			<StateCell state="menu · confirm purge" provenance="real">
				<MessageRowMenuCase variant="confirmPurge" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 17. Извлечённые части пикера эмодзи -->
	<Specimen
		file="src/lib/features/broadcasts/ui/chat-parts/EmojiPickerSearch.svelte · EmojiPickerEmojiTab.svelte · EmojiPickerStickerTab.svelte · EmojiPickerGifTab.svelte · EmojiPickerEmojiGrid.svelte · EmojiPickerStickerTile.svelte · EmojiPickerGifTile.svelte · EmojiPickerPackButton.svelte · PickerSectionLabel.svelte · PickerEmpty.svelte"
		provenance="mock"
		note="Пикер разложен на поиск, три вкладки, сетку эмодзи, плитки стикеров/GIF, кнопки паков, подписи и пустые состояния. Это настоящие части с реальными пропсами; query передан фиксированно (поиск и «пусто»), переключение категорий и паков работает. Данные паков — mock."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="emoji · recent + categories" provenance="real">
				<EmojiPickerPartsCase variant="emoji" />
			</StateCell>
			<StateCell state="emoji · search кофе" provenance="real">
				<EmojiPickerPartsCase variant="emoji-search" />
			</StateCell>
			<StateCell state="stickers · packs + recent" provenance="real">
				<EmojiPickerPartsCase variant="stickers" />
			</StateCell>
			<StateCell state="stickers · search ёж" provenance="real">
				<EmojiPickerPartsCase variant="stickers-search" />
			</StateCell>
			<StateCell state="stickers · empty" provenance="real">
				<EmojiPickerPartsCase variant="stickers-empty" />
			</StateCell>
			<StateCell state="gifs · packs" provenance="real">
				<EmojiPickerPartsCase variant="gifs" />
			</StateCell>
			<StateCell state="gifs · search аплод" provenance="real">
				<EmojiPickerPartsCase variant="gifs-search" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 18. Извлечённые части композера -->
	<Specimen
		file="src/lib/features/broadcasts/ui/chat-parts/ComposerTextarea.svelte · ComposerAttachmentMenu.svelte · ComposerMuteNotice.svelte · ComposerEditingNotice.svelte · ComposerStatusBar.svelte · ComposerReplyPreview.svelte · ComposerLinkPreview.svelte · ComposerIllustrationPreview.svelte · ComposerMomentPreview.svelte"
		provenance="mock"
		note="Части, на которые разложен BroadcastChatComposer: textarea с зеркалом @mention-подсветки, триггер меню вложений, баннеры mute/editing, статус-строка счётчика/ошибки/link-hint, превью reply/link/иллюстраций/момента. Все компоненты настоящие, данные — mock; поля ввода локальные, сеть не задействована."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="textarea · @mention mirror" provenance="real">
				<ComposerPartsCase variant="textarea" />
			</StateCell>
			<StateCell state="attachment menu · open" provenance="real">
				<ComposerPartsCase variant="attachment-menu" />
			</StateCell>
			<StateCell state="mute notice" provenance="real">
				<ComposerPartsCase variant="mute" />
			</StateCell>
			<StateCell state="editing notice" provenance="real">
				<ComposerPartsCase variant="editing" />
			</StateCell>
			<StateCell state="status · char counter" provenance="real">
				<ComposerPartsCase variant="status" />
			</StateCell>
			<StateCell state="status · error" provenance="real">
				<ComposerPartsCase variant="status-error" />
			</StateCell>
			<StateCell state="status · slow mode" provenance="real">
				<ComposerPartsCase variant="status-slow" />
			</StateCell>
			<StateCell state="reply preview" provenance="real">
				<ComposerPartsCase variant="reply" />
			</StateCell>
			<StateCell state="link preview" provenance="real">
				<ComposerPartsCase variant="link" />
			</StateCell>
			<StateCell state="illustrations · spoilers" provenance="real">
				<ComposerPartsCase variant="illustrations" />
			</StateCell>
			<StateCell state="moment preview" provenance="real">
				<ComposerPartsCase variant="moments" />
			</StateCell>
		</div>
	</Specimen>

	<!-- 19. Извлечённые части ленты чата -->
	<Specimen
		file="src/lib/features/broadcasts/ui/chat-parts/ChatListSkeleton.svelte · ChatListSelectionBar.svelte · ChatListScrollButtons.svelte"
		provenance="mock"
		note="Части, на которые разложен BroadcastChatList: гидратационный skeleton, панель выбранных сообщений (copy/delete) и плавающие кнопки перехода к упоминанию/вниз. Реальные компоненты с реальными пропсами; обработчики — no-op, пустая панель выбора показывает disabled-кнопки."
	>
		<div class="ub-state-grid bc-grid">
			<StateCell state="hydration skeleton" provenance="real">
				<ChatListPartsCase variant="skeleton" />
			</StateCell>
			<StateCell state="selection · 2" provenance="real">
				<ChatListPartsCase variant="selection" />
			</StateCell>
			<StateCell state="selection · empty" provenance="real">
				<ChatListPartsCase variant="selection-empty" />
			</StateCell>
			<StateCell state="scroll to mention + bottom" provenance="real">
				<ChatListPartsCase variant="scroll" />
			</StateCell>
		</div>
	</Specimen>
</BoardSection>

<style>
	.bc-note {
		max-width: 900px;
		margin-top: -28px;
	}
	.bc-grid {
		max-width: 2040px;
	}
	.bc-force-block > :global(div) {
		display: flex !important;
	}
</style>
