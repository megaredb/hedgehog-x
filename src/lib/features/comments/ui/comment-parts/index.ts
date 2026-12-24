// Public API of the comments UI parts.
export { default as TelegramComments } from './TelegramComments.svelte';
export { default as CommentsNotice } from './CommentsNotice.svelte';
export { default as TelegramCommentsOffline } from './TelegramCommentsOffline.svelte';
export { default as TelegramCommentsUnlinked } from './TelegramCommentsUnlinked.svelte';
export { default as TelegramCommentsError } from './TelegramCommentsError.svelte';
export { default as TelegramCommentsLoading } from './TelegramCommentsLoading.svelte';
export { default as TelegramCommentsDirectLink } from './TelegramCommentsDirectLink.svelte';
export { default as TelegramCommentsWidget } from './TelegramCommentsWidget.svelte';
export { default as ChapterCommentsHeader } from './ChapterCommentsHeader.svelte';
export { default as ChapterCommentsBody } from './ChapterCommentsBody.svelte';
export { telegramWidget, type TelegramWidgetParams } from './telegram-widget-action';
export {
	TELEGRAM_WIDGET_SRC,
	TELEGRAM_WIDGET_TIMEOUT_MS,
	commentsEdgeMargin,
	commentsEdgePadding,
	resolveTelegramCommentsPhase,
	telegramWidgetAttributes,
	type TelegramCommentsPhase,
	type TelegramCommentsStateInput,
	type TelegramWidgetStatus
} from './telegramComments';
export {
	CHAPTER_COMMENTS_STICK_THRESHOLD,
	chapterCommentsDiscussionUrl,
	chapterCommentsTitle,
	isCommentsNearBottom,
	type CommentsScrollMetrics
} from './chapterComments';
