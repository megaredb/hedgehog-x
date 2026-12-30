import {
	pgTable,
	integer,
	bigint,
	jsonb,
	doublePrecision,
	text,
	boolean,
	primaryKey,
	timestamp,
	varchar,
	index,
	uniqueIndex,
	unique,
	uuid,
	date,
	check,
	serial
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import { user } from '$lib/server/db/auth.schema';
import type { SitePageData, SiteSocialLink } from '$lib/shared/types';
import type { LastPlayerState } from '$lib/shared/settings';
import type { TelegramInlineKeyboard } from '$lib/entities/notification';
import type { DriveImportJobItem } from '$lib/server/drive/job-types';

export const books = pgTable(
	'books',
	{
		id: varchar('id', { length: 128 }).primaryKey(),
		title: varchar('title', { length: 255 }).notNull(),
		description: text('description'),
		coverUrl: varchar('cover_url', { length: 1024 }),
		coverWidth: integer('cover_width'),
		coverHeight: integer('cover_height'),
		blurhash: varchar('blurhash', { length: 100 }),
		themeColor: varchar('theme_color', { length: 6 }),
		/** Optional background image for the home showcase, independent of the cover. */
		homeImageUrl: varchar('home_image_url', { length: 2048 }),
		/** Optional background video for the home showcase (R2 URL; legacy column name). */
		homeVideoUrl: varchar('video_url', { length: 2048 }),
		/** Mobile object-position percentages (50 = center); desktop keeps center. */
		homeImagePortraitX: integer('home_image_portrait_x').notNull().default(50),
		homeImagePortraitY: integer('home_image_portrait_y').notNull().default(50),
		homeImageLandscapeX: integer('home_image_landscape_x').notNull().default(50),
		homeImageLandscapeY: integer('home_image_landscape_y').notNull().default(50),
		homeVideoPortraitX: integer('home_video_portrait_x').notNull().default(50),
		homeVideoPortraitY: integer('home_video_portrait_y').notNull().default(50),
		homeVideoLandscapeX: integer('home_video_landscape_x').notNull().default(50),
		homeVideoLandscapeY: integer('home_video_landscape_y').notNull().default(50),
		/** Manual order used on the home page and in the public catalog. */
		sortOrder: integer('sort_order').notNull().default(0),
		status: varchar('status', { length: 50 }).default('ongoing'),
		createdAt: timestamp('created_at').defaultNow(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
	},
	(t) => [
		check(
			'books_status_check',
			sql`${t.status} is null or ${t.status} in ('ongoing','completed','hiatus','dropped')`
		),
		check(
			'books_theme_color_check',
			sql`${t.themeColor} is null or ${t.themeColor} ~ '^[0-9a-fA-F]{6}$'`
		)
	]
);

export const volumes = pgTable(
	'volumes',
	{
		id: varchar('id', { length: 128 }).primaryKey(),
		bookId: varchar('book_id', { length: 128 })
			.references(() => books.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		/** Null for unofficial/non-numbered volumes. */
		volumeNumber: integer('volume_number'),
		/** Manual ordering; official numbers may be null, position is independent. */
		sortOrder: integer('sort_order').notNull().default(0),
		/** Optional display label for non-numbered volumes/extras (falls back to "Том N"). */
		displayLabel: varchar('display_label', { length: 120 }),
		/** Optional free-form badge, e.g. "Фанфик", "Спецвыпуск", "Бонус". */
		badgeLabel: varchar('badge_label', { length: 80 }),
		title: varchar('title', { length: 255 }).notNull(),
		description: text('description'),
		coverUrl: varchar('cover_url', { length: 1024 }),
		coverWidth: integer('cover_width'),
		coverHeight: integer('cover_height'),
		blurhash: varchar('blurhash', { length: 100 }),
		status: varchar('status', { length: 50 }).default('ongoing'),
		published: boolean('published').notNull().default(true),
		createdAt: timestamp('created_at').defaultNow(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
	},
	(t) => [
		index('volumes_book_id_idx').on(t.bookId),
		uniqueIndex('volumes_book_number_unique').on(t.bookId, t.volumeNumber),
		check(
			'volumes_status_check',
			sql`${t.status} is null or ${t.status} in ('ongoing','completed','hiatus','dropped')`
		)
	]
);

export const chapters = pgTable(
	'chapters',
	{
		id: varchar('id', { length: 128 }).primaryKey(),
		volumeId: varchar('volume_id', { length: 128 })
			.references(() => volumes.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		chapterNumber: integer('chapter_number').notNull(),
		/** Optional parent chapter when a large chapter is split into several audio files. */
		parentChapterId: varchar('parent_chapter_id', { length: 128 }),
		/** Explicit order among the parts of one chapter (1 = first part). */
		partOrder: integer('part_order'),
		title: varchar('title', { length: 255 }).notNull(),
		audioUrl: varchar('audio_url', { length: 2048 }).notNull(),
		durationSeconds: doublePrecision('duration_seconds').notNull(),
		audioSizeBytes: bigint('audio_size_bytes', { mode: 'number' }),
		telegramPostUrl: varchar('telegram_post_url', { length: 1024 }),
		published: boolean('published').notNull().default(false),
		createdAt: timestamp('created_at').defaultNow(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
	},
	(t) => [
		index('chapters_volume_id_idx').on(t.volumeId),
		uniqueIndex('chapters_volume_number_unique').on(t.volumeId, t.chapterNumber)
	]
);

export const audioVersions = pgTable('audio_versions', {
	id: varchar('id', { length: 64 }).primaryKey(),
	label: varchar('label', { length: 120 }).notNull(),
	description: text('description'),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at').defaultNow()
});

export const chapterAudioVersions = pgTable(
	'chapter_audio_versions',
	{
		id: varchar('id', { length: 200 }).primaryKey(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 })
			.references(() => audioVersions.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		title: varchar('title', { length: 255 }).notNull(),
		audioUrl: varchar('audio_url', { length: 2048 }).notNull(),
		durationSeconds: doublePrecision('duration_seconds').notNull(),
		audioSizeBytes: bigint('audio_size_bytes', { mode: 'number' }),
		telegramPostUrl: varchar('telegram_post_url', { length: 1024 }),
		chapterStart: integer('chapter_start').notNull(),
		chapterEnd: integer('chapter_end').notNull(),
		createdAt: timestamp('created_at').defaultNow()
	},
	(t) => [
		index('chapter_audio_versions_chapter_id_idx').on(t.chapterId),
		index('chapter_audio_versions_version_id_idx').on(t.versionId),
		uniqueIndex('chapter_audio_versions_chapter_version_unique').on(t.chapterId, t.versionId)
	]
);

export const listeningProgress = pgTable(
	'listening_progress',
	{
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		progressSeconds: integer('progress_seconds').notNull().default(0),
		isCompleted: boolean('is_completed').default(false),
		updatedAt: timestamp('updated_at').defaultNow()
	},
	(t) => [
		primaryKey({ columns: [t.userId, t.chapterId, t.versionId] }),
		index('progress_chapter_idx').on(t.chapterId),
		index('progress_version_idx').on(t.versionId)
	]
);

export const listeningHistory = pgTable(
	'listening_history',
	{
		id: varchar('id', { length: 36 }).primaryKey(),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		startedAt: timestamp('started_at').notNull(),
		endedAt: timestamp('ended_at').notNull(),
		startPositionSeconds: integer('start_position_seconds').notNull().default(0),
		endPositionSeconds: integer('end_position_seconds').notNull().default(0),
		listenedSeconds: integer('listened_seconds').notNull().default(0),
		isCompleted: boolean('is_completed').notNull().default(false)
	},
	(t) => [
		index('listening_history_user_ended_idx').on(t.userId, t.endedAt),
		index('listening_history_chapter_idx').on(t.chapterId)
	]
);

export const volumeLikes = pgTable(
	'volume_likes',
	{
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		volumeId: varchar('volume_id', { length: 128 })
			.references(() => volumes.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		createdAt: timestamp('created_at').defaultNow()
	},
	(t) => [
		primaryKey({ columns: [t.userId, t.volumeId] }),
		index('volume_likes_volume_idx').on(t.volumeId)
	]
);

export const chapterLikes = pgTable(
	'chapter_likes',
	{
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		createdAt: timestamp('created_at').defaultNow()
	},
	(t) => [
		primaryKey({ columns: [t.userId, t.chapterId, t.versionId] }),
		index('chapter_likes_chapter_idx').on(t.chapterId),
		index('chapter_likes_version_idx').on(t.versionId)
	]
);

export const bookmarks = pgTable(
	'bookmarks',
	{
		id: varchar('id', { length: 36 }).primaryKey(),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		broadcastId: varchar('broadcast_id', { length: 128 }),
		/** Playlist item of a multi-chapter broadcast; null for legacy chapter bookmarks. */
		broadcastItemId: varchar('broadcast_item_id', { length: 36 }),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		timestampSeconds: integer('timestamp_seconds').notNull(),
		endTimestampSeconds: integer('end_timestamp_seconds'),
		note: varchar('note', { length: 500 }),
		createdAt: timestamp('created_at').defaultNow()
	},
	(t) => [
		index('bookmarks_user_idx').on(t.userId),
		index('bookmarks_chapter_idx').on(t.chapterId),
		index('bookmarks_version_idx').on(t.versionId)
	]
);

export const illustrations = pgTable(
	'illustrations',
	{
		id: varchar('id', { length: 128 }).primaryKey(),
		volumeId: varchar('volume_id', { length: 128 })
			.references(() => volumes.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		imageUrl: varchar('image_url', { length: 1024 }).notNull(),
		blurhash: varchar('blurhash', { length: 100 }),
		caption: varchar('caption', { length: 255 }),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: timestamp('created_at').defaultNow(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.$onUpdate(() => new Date())
	},
	(t) => [index('illustrations_volume_id_idx').on(t.volumeId)]
);

export const chapterIllustrations = pgTable(
	'chapter_illustrations',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		illustrationId: varchar('illustration_id', { length: 128 })
			.references(() => illustrations.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		showAtSeconds: doublePrecision('show_at_seconds').notNull().default(0),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(t) => [
		index('chapter_illustrations_chapter_idx').on(t.chapterId),
		index('chapter_illustrations_illustration_idx').on(t.illustrationId),
		uniqueIndex('chapter_illustrations_chapter_illustration_unique').on(
			t.chapterId,
			t.illustrationId
		)
	]
);

export const sitePages = pgTable(
	'site_pages',
	{
		key: varchar('key', { length: 32 }).primaryKey(),
		title: varchar('title', { length: 255 }).notNull(),
		intro: text('intro').notNull().default(''),
		content: text('content').notNull().default(''),
		data: jsonb('data').$type<SitePageData>().notNull().default({}),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(t) => [check('site_pages_key_check', sql`${t.key} in ('about', 'support', 'community')`)]
);

export const siteSettings = pgTable('site_settings', {
	key: varchar('key', { length: 64 }).primaryKey(),
	value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
	updatedAt: timestamp('updated_at')
		.defaultNow()
		.notNull()
		.$onUpdate(() => new Date())
});

export const translators = pgTable('translators', {
	id: varchar('id', { length: 36 })
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	name: varchar('name', { length: 255 }).notNull(),
	role: varchar('role', { length: 120 }),
	description: text('description'),
	url: varchar('url', { length: 1024 }),
	links: jsonb('links').$type<SiteSocialLink[]>().notNull().default([]),
	userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
	enabled: boolean('enabled').notNull().default(true),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	updatedAt: timestamp('updated_at')
		.defaultNow()
		.notNull()
		.$onUpdate(() => new Date())
});

export const broadcasts = pgTable(
	'broadcasts',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		title: varchar('title', { length: 255 }).notNull(),
		description: text('description'),
		coverUrl: varchar('cover_url', { length: 1024 }),
		coverBlurhash: varchar('cover_blurhash', { length: 100 }),
		scheduledStartAt: timestamp('scheduled_start_at').notNull(),
		startedAt: timestamp('started_at'),
		endedAt: timestamp('ended_at'),
		/** Set when an unstarted broadcast is cancelled/resumable draft; hidden from non-owners. */
		cancelledAt: timestamp('cancelled_at'),
		saveRecording: boolean('save_recording').notNull().default(true),
		publishAfterEnd: boolean('publish_after_end').notNull().default(true),
		chatEnabled: boolean('chat_enabled').notNull().default(true),
		/** Start automatically at scheduledStartAt; false waits for a manual start. */
		autoStart: boolean('auto_start').notNull().default(true),
		chatSlowModeSeconds: integer('chat_slow_mode_seconds').notNull().default(0),
		pinnedMessageId: varchar('pinned_message_id', { length: 36 }),
		publishedAt: timestamp('published_at'),
		/** Audio version selected for this broadcast; 'default' means the chapter's own audio. */
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		/** Set for subscriber-hosted broadcasts; null means an official admin broadcast. */
		hostUserId: text('host_user_id').references(() => user.id, { onDelete: 'set null' }),
		/** Host-controlled playback override (subscriber broadcasts only). */
		playbackPositionSeconds: integer('playback_position_seconds'),
		playbackUpdatedAt: timestamp('playback_updated_at'),
		playbackPlaying: boolean('playback_playing').notNull().default(false),
		/** Current host playback rate; every timeline segment snapshots the rate it played at. */
		playbackRate: doublePrecision('playback_rate').notNull().default(1),
		/** Illustration the host is showing to every viewer right now. */
		activeIllustrationId: varchar('active_illustration_id', { length: 128 }),
		/** Item within broadcast_items that is playing (or was played last). */
		currentItemId: varchar('current_item_id', { length: 36 }),
		createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(t) => [
		index('broadcasts_chapter_idx').on(t.chapterId),
		index('broadcasts_host_idx').on(t.hostUserId),
		index('broadcasts_start_idx').on(t.scheduledStartAt),
		index('broadcasts_published_idx').on(t.publishedAt)
	]
);

export const broadcastItems = pgTable(
	'broadcast_items',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		position: integer('position').notNull().default(0),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		/** Snapshot of what was played, independent of later chapter edits. */
		title: varchar('title', { length: 255 }).notNull(),
		chapterNumber: integer('chapter_number').notNull(),
		volumeId: varchar('volume_id', { length: 128 }).notNull(),
		volumeTitle: varchar('volume_title', { length: 255 }).notNull(),
		bookId: varchar('book_id', { length: 128 }).notNull(),
		bookTitle: varchar('book_title', { length: 255 }).notNull(),
		audioUrl: varchar('audio_url', { length: 2048 }).notNull(),
		durationSeconds: doublePrecision('duration_seconds').notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('broadcast_items_broadcast_position_idx').on(t.broadcastId, t.position),
		index('broadcast_items_chapter_idx').on(t.chapterId)
	]
);

/** Immutable program-time map of what was actually played in a broadcast. */
export const broadcastTimelineSegments = pgTable(
	'broadcast_timeline_segments',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		itemId: varchar('item_id', { length: 36 })
			.references(() => broadcastItems.id, { onDelete: 'cascade' })
			.notNull(),
		programStartSeconds: integer('program_start_seconds').notNull(),
		programEndSeconds: integer('program_end_seconds'),
		audioStartSeconds: doublePrecision('audio_start_seconds').notNull().default(0),
		audioEndSeconds: doublePrecision('audio_end_seconds'),
		playbackRate: doublePrecision('playback_rate').notNull().default(1),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('broadcast_timeline_program_idx').on(t.broadcastId, t.programStartSeconds),
		index('broadcast_timeline_item_idx').on(t.itemId),
		// At most one open timeline segment per broadcast; concurrent syncs/inserts cannot duplicate it.
		uniqueIndex('broadcast_timeline_open_segment_idx')
			.on(t.broadcastId)
			.where(sql`${t.programEndSeconds} is null`)
	]
);
export type BroadcastItemRow = typeof broadcastItems.$inferSelect;
export type BroadcastTimelineSegmentRow = typeof broadcastTimelineSegments.$inferSelect;

export const broadcastMessages = pgTable(
	'broadcast_messages',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		body: text('body').notNull(),
		replyToId: varchar('reply_to_id', { length: 36 }),
		replyToName: varchar('reply_to_name', { length: 255 }),
		replyToBody: text('reply_to_body'),
		linkUrl: varchar('link_url', { length: 2048 }),
		linkTitle: varchar('link_title', { length: 255 }),
		linkDescription: text('link_description'),
		linkImage: varchar('link_image', { length: 2048 }),
		taggedIllustrationIds: jsonb('tagged_illustration_ids')
			.$type<string[]>()
			.notNull()
			.default(sql`'[]'::jsonb`),
		taggedMomentKeys: jsonb('tagged_moment_keys')
			.$type<string[]>()
			.notNull()
			.default(sql`'[]'::jsonb`),
		/** Sticker/GIF attachment ids; resolved to catalog rows when messages are listed. */
		stickerId: varchar('sticker_id', { length: 36 }),
		gifId: varchar('gif_id', { length: 36 }),
		/** Audio position when the message was sent (host-controlled broadcasts can seek). */
		offsetSeconds: integer('offset_seconds'),
		editedAt: timestamp('edited_at'),
		deletedAt: timestamp('deleted_at'),
		deletedBy: text('deleted_by').references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('broadcast_messages_broadcast_time_idx').on(t.broadcastId, t.createdAt),
		index('broadcast_messages_broadcast_active_idx').on(t.broadcastId, t.deletedAt, t.createdAt)
	]
);

export const broadcastPinEvents = pgTable(
	'broadcast_pin_events',
	{
		id: serial('id').primaryKey(),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		messageId: varchar('message_id', { length: 36 }).references(() => broadcastMessages.id, {
			onDelete: 'set null'
		}),
		action: varchar('action', { length: 16 }).notNull(),
		actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [index('broadcast_pin_events_time_idx').on(t.broadcastId, t.createdAt, t.id)]
);

export const broadcastChatMutes = pgTable(
	'broadcast_chat_mutes',
	{
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		mutedBy: text('muted_by').references(() => user.id, { onDelete: 'set null' }),
		/** Null means muted until the broadcast ends (or until unmuted if already ended). */
		expiresAt: timestamp('expires_at'),
		reason: varchar('reason', { length: 240 }),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		primaryKey({ columns: [t.broadcastId, t.userId] }),
		index('broadcast_chat_mutes_broadcast_idx').on(t.broadcastId)
	]
);

export const broadcastListeners = pgTable(
	'broadcast_listeners',
	{
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		joinedAt: timestamp('joined_at').defaultNow().notNull(),
		lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
		leftAt: timestamp('left_at')
	},
	(t) => [
		primaryKey({ columns: [t.broadcastId, t.userId] }),
		index('broadcast_listeners_seen_idx').on(t.lastSeenAt),
		index('broadcast_listeners_broadcast_seen_idx').on(t.broadcastId, t.lastSeenAt)
	]
);

export const broadcastIllustrations = pgTable(
	'broadcast_illustrations',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		illustrationId: varchar('illustration_id', { length: 128 })
			.references(() => illustrations.id, { onDelete: 'cascade' })
			.notNull(),
		showAtSeconds: integer('show_at_seconds').notNull().default(0),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(t) => [uniqueIndex('broadcast_illustration_unique').on(t.broadcastId, t.illustrationId)]
);

export const broadcastReactions = pgTable(
	'broadcast_reactions',
	{
		messageId: varchar('message_id', { length: 36 })
			.references(() => broadcastMessages.id, { onDelete: 'cascade' })
			.notNull(),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		emoji: varchar('emoji', { length: 8 }).notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [primaryKey({ columns: [t.messageId, t.userId, t.emoji] })]
);

export const broadcastReactionEmojis = pgTable('broadcast_reaction_emojis', {
	emoji: varchar('emoji', { length: 32 }).primaryKey(),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const broadcastStickerPacks = pgTable(
	'broadcast_sticker_packs',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		title: varchar('title', { length: 120 }).notNull(),
		coverStickerId: varchar('cover_sticker_id', { length: 36 }),
		isActive: boolean('is_active').notNull().default(true),
		sortOrder: integer('sort_order').notNull().default(0),
		source: varchar('source', { length: 16 }).notNull().default('manual'),
		telegramSetName: varchar('telegram_set_name', { length: 64 }),
		telegramStickerType: varchar('telegram_sticker_type', { length: 16 }),
		importState: varchar('import_state', { length: 16 }).notNull().default('ready'),
		importTotal: integer('import_total').notNull().default(0),
		importDone: integer('import_done').notNull().default(0),
		importError: text('import_error'),
		/** Cross-process lease for the Telegram sticker import worker. */
		importLeaseOwner: varchar('import_lease_owner', { length: 64 }),
		importLeaseExpiresAt: timestamp('import_lease_expires_at'),
		importUploadedBy: text('import_uploaded_by'),
		lastSyncedAt: timestamp('last_synced_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [uniqueIndex('broadcast_sticker_packs_telegram_set_idx').on(t.telegramSetName)]
);

export const broadcastStickers = pgTable(
	'broadcast_stickers',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		packId: varchar('pack_id', { length: 36 })
			.references(() => broadcastStickerPacks.id, { onDelete: 'cascade' })
			.notNull(),
		mediaUrl: text('media_url').notNull(),
		mediaType: varchar('media_type', { length: 16 }).notNull().default('webp'),
		emoji: varchar('emoji', { length: 32 }),
		isActive: boolean('is_active').notNull().default(true),
		sortOrder: integer('sort_order').notNull().default(0),
		telegramFileId: text('telegram_file_id'),
		telegramFileUniqueId: varchar('telegram_file_unique_id', { length: 128 }),
		width: integer('width'),
		height: integer('height'),
		fileSize: integer('file_size'),
		sourceRemovedAt: timestamp('source_removed_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [
		index('broadcast_stickers_pack_idx').on(t.packId, t.sortOrder),
		uniqueIndex('broadcast_stickers_telegram_unique_idx').on(t.packId, t.telegramFileUniqueId)
	]
);

export const broadcastGifPacks = pgTable('broadcast_gif_packs', {
	id: varchar('id', { length: 36 })
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	title: varchar('title', { length: 120 }).notNull(),
	coverGifId: varchar('cover_gif_id', { length: 36 }),
	isActive: boolean('is_active').notNull().default(true),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const broadcastGifs = pgTable(
	'broadcast_gifs',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		packId: varchar('pack_id', { length: 36 }).references(() => broadcastGifPacks.id, {
			onDelete: 'set null'
		}),
		title: varchar('title', { length: 120 }).notNull(),
		mediaUrl: text('media_url').notNull(),
		isActive: boolean('is_active').notNull().default(true),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [index('broadcast_gifs_pack_idx').on(t.packId, t.sortOrder)]
);

export const broadcastViews = pgTable(
	'broadcast_views',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		kind: varchar('kind', { length: 16 }).notNull().default('live'),
		startedAt: timestamp('started_at').defaultNow().notNull(),
		lastSeenAt: timestamp('last_seen_at').defaultNow().notNull()
	},
	(t) => [
		index('broadcast_views_broadcast_idx').on(t.broadcastId, t.startedAt),
		index('broadcast_views_broadcast_user_kind_idx').on(t.broadcastId, t.userId, t.kind)
	]
);

export const broadcastProgress = pgTable(
	'broadcast_progress',
	{
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		broadcastId: varchar('broadcast_id', { length: 36 })
			.references(() => broadcasts.id, { onDelete: 'cascade' })
			.notNull(),
		/** Last playback mode; live positions are stored for diagnostics, replay is resumable. */
		kind: varchar('kind', { length: 16 }).notNull().default('replay'),
		positionSeconds: integer('position_seconds').notNull().default(0),
		isCompleted: boolean('is_completed').notNull().default(false),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.broadcastId] }),
		index('broadcast_progress_broadcast_idx').on(table.broadcastId),
		index('broadcast_progress_updated_idx').on(table.updatedAt)
	]
);

export const booksRelations = relations(books, ({ many }) => ({
	volumes: many(volumes)
}));

export const volumesRelations = relations(volumes, ({ one, many }) => ({
	book: one(books, {
		fields: [volumes.bookId],
		references: [books.id]
	}),
	chapters: many(chapters),
	illustrations: many(illustrations)
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
	volume: one(volumes, {
		fields: [chapters.volumeId],
		references: [volumes.id]
	}),
	audioVersions: many(chapterAudioVersions)
}));

export const audioVersionsRelations = relations(audioVersions, ({ many }) => ({
	chapterTracks: many(chapterAudioVersions)
}));

export const chapterAudioVersionsRelations = relations(chapterAudioVersions, ({ one }) => ({
	chapter: one(chapters, {
		fields: [chapterAudioVersions.chapterId],
		references: [chapters.id]
	}),
	version: one(audioVersions, {
		fields: [chapterAudioVersions.versionId],
		references: [audioVersions.id]
	})
}));

export const illustrationsRelations = relations(illustrations, ({ one }) => ({
	volume: one(volumes, {
		fields: [illustrations.volumeId],
		references: [volumes.id]
	})
}));

export const listeningSessions = pgTable(
	'listening_sessions',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		bookId: varchar('book_id', { length: 128 }).references(() => books.id, { onDelete: 'cascade' }),
		volumeId: varchar('volume_id', { length: 128 }).references(() => volumes.id, {
			onDelete: 'cascade'
		}),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		listenedSeconds: integer('listened_seconds').notNull(),
		hasHeatmapData: boolean('has_heatmap_data').notNull().default(false),
		startedAt: timestamp('started_at').defaultNow().notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [
		index('listening_sessions_user_idx').on(table.userId),
		index('listening_sessions_chapter_idx').on(table.chapterId),
		index('listening_sessions_started_at_idx').on(table.startedAt),
		// A continuous listen is split into 30s heartbeat chunks sharing the same
		// (user, chapter, version, startedAt) logical key. Guests have a NULL user,
		// so NULLS NOT DISTINCT is required for their sessions to dedupe as well.
		unique('listening_sessions_logical_unique')
			.on(table.userId, table.chapterId, table.versionId, table.startedAt)
			.nullsNotDistinct()
	]
);

export const dailyListeningStats = pgTable(
	'daily_listening_stats',
	{
		id: varchar('id', { length: 128 }).primaryKey(),
		date: varchar('date', { length: 10 }).notNull(), // 'YYYY-MM-DD'
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		bookId: varchar('book_id', { length: 128 }).references(() => books.id, { onDelete: 'cascade' }),
		chapterId: varchar('chapter_id', { length: 128 }).references(() => chapters.id, {
			onDelete: 'cascade'
		}),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		totalSeconds: integer('total_seconds').notNull().default(0),
		sessionsCount: integer('sessions_count').notNull().default(1),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(table) => [
		index('daily_stats_date_idx').on(table.date),
		index('daily_stats_book_idx').on(table.bookId),
		index('daily_stats_user_idx').on(table.userId),
		uniqueIndex('daily_stats_unique_entry').on(
			table.date,
			table.bookId,
			table.chapterId,
			table.versionId,
			table.userId
		),
		index('daily_stats_version_idx').on(table.versionId)
	]
);

export const listeningHeatmapBuckets = pgTable(
	'listening_heatmap_buckets',
	{
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		bucket: integer('bucket').notNull(),
		weight: doublePrecision('weight').notNull().default(0),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [
		primaryKey({ columns: [table.chapterId, table.versionId, table.bucket] }),
		index('listening_heatmap_bucket_chapter_idx').on(table.chapterId, table.versionId)
	]
);

/**
 * Server-side daily credit budget for listening analytics.
 * Keyed by UTC analytics day (the dateKey attributed to the session), the
 * listener (signed-in user or a hashed guest identity) and the chapter. It
 * bounds replay/backfill abuse while still letting a listener finish a chapter
 * more than once per day. See `computeDailyListenCreditCap`.
 */
export const listeningDailyCredits = pgTable(
	'listening_daily_credits',
	{
		date: varchar('date', { length: 10 }).notNull(),
		listenerKey: text('listener_key').notNull(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		creditedSeconds: integer('credited_seconds').notNull().default(0),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [primaryKey({ columns: [table.date, table.listenerKey, table.chapterId] })]
);

/**
 * Atomic hourly budget for anonymous listening heartbeats. One row per hashed
 * guest identity and fixed hour window; reserves are single-statement upserts
 * so concurrent server processes cannot over-spend the same budget.
 */
export const anonymousListenQuotas = pgTable(
	'anonymous_listen_quotas',
	{
		quotaKey: text('quota_key').notNull(),
		windowStart: timestamp('window_start').notNull(),
		used: integer('used').notNull().default(0),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [
		primaryKey({ columns: [table.quotaKey, table.windowStart] }),
		index('anonymous_listen_quotas_window_idx').on(table.windowStart)
	]
);

export const listeningSessionsRelations = relations(listeningSessions, ({ one }) => ({
	user: one(user, {
		fields: [listeningSessions.userId],
		references: [user.id]
	}),
	book: one(books, {
		fields: [listeningSessions.bookId],
		references: [books.id]
	}),
	volume: one(volumes, {
		fields: [listeningSessions.volumeId],
		references: [volumes.id]
	}),
	chapter: one(chapters, {
		fields: [listeningSessions.chapterId],
		references: [chapters.id]
	})
}));

export const dailyListeningStatsRelations = relations(dailyListeningStats, ({ one }) => ({
	user: one(user, {
		fields: [dailyListeningStats.userId],
		references: [user.id]
	}),
	book: one(books, {
		fields: [dailyListeningStats.bookId],
		references: [books.id]
	}),
	chapter: one(chapters, {
		fields: [dailyListeningStats.chapterId],
		references: [chapters.id]
	})
}));

/** One row per authenticated user per Moscow calendar day they visited the site. */
export const userVisitDays = pgTable(
	'user_visit_days',
	{
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		date: varchar('date', { length: 10 }).notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(t) => [primaryKey({ columns: [t.userId, t.date] }), index('user_visit_days_date_idx').on(t.date)]
);

export const subscriptions = pgTable(
	'subscriptions',
	{
		userId: text('user_id')
			.primaryKey()
			.references(() => user.id, { onDelete: 'cascade' }),
		manualExpiresAt: timestamp('manual_expires_at'),
		isLifetime: boolean('is_lifetime').notNull().default(false),
		revokedAt: timestamp('revoked_at'),
		revokedRemainingMs: bigint('revoked_remaining_ms', { mode: 'number' }),
		blockedAt: timestamp('blocked_at'),
		blockedReason: varchar('blocked_reason', { length: 500 }),
		blockedRemainingMs: bigint('blocked_remaining_ms', { mode: 'number' }),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
		updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' })
	},
	(table) => [index('subscriptions_manual_expires_idx').on(table.manualExpiresAt)]
);

export const subscriptionSources = pgTable(
	'subscription_sources',
	{
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		provider: varchar('provider', { length: 16 }).notNull(),
		externalId: varchar('external_id', { length: 64 }).notNull(),
		active: boolean('active').notNull().default(false),
		checkedAt: timestamp('checked_at'),
		lastError: varchar('last_error', { length: 500 }),
		metadata: text('metadata'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.provider] }),
		index('subscription_sources_provider_external_idx').on(table.provider, table.externalId)
	]
);

export const subscriptionEvents = pgTable(
	'subscription_events',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		type: varchar('type', { length: 32 }).notNull(),
		source: varchar('source', { length: 16 }).notNull(),
		/** Client idempotency key scoped by (user, operation/type) for grantManual replays. */
		idempotencyKey: varchar('idempotency_key', { length: 128 }),
		days: integer('days'),
		amountRub: integer('amount_rub'),
		pricePerDay: integer('price_per_day'),
		beforeExpiresAt: timestamp('before_expires_at'),
		afterExpiresAt: timestamp('after_expires_at'),
		beforeLifetime: boolean('before_lifetime'),
		afterLifetime: boolean('after_lifetime'),
		provider: varchar('provider', { length: 16 }),
		externalId: varchar('external_id', { length: 64 }),
		adminUserId: text('admin_user_id').references(() => user.id, { onDelete: 'set null' }),
		note: varchar('note', { length: 500 }),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [
		index('subscription_events_user_created_idx').on(table.userId, table.createdAt),
		index('subscription_events_type_idx').on(table.type),
		uniqueIndex('subscription_events_user_operation_idempotency_idx')
			.on(table.userId, table.type, table.idempotencyKey)
			.where(sql`${table.idempotencyKey} is not null`)
	]
);

export const userCryptoWallets = pgTable(
	'user_crypto_wallets',
	{
		id: uuid('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		address: varchar('address', { length: 128 }).notNull(),
		addressRaw: varchar('address_raw', { length: 80 }).notNull(),
		network: varchar('network', { length: 16 }).notNull().default('ton'),
		appName: varchar('app_name', { length: 64 }),
		verifiedAt: timestamp('verified_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('user_crypto_wallets_address_raw_idx').on(table.addressRaw),
		index('user_crypto_wallets_user_id_idx').on(table.userId)
	]
);

export const donationLedger = pgTable(
	'donation_ledger',
	{
		id: uuid('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		donorKey: uuid('donor_key').notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		amountRub: integer('amount_rub').notNull(),
		pricePerDay: integer('price_per_day'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		source: varchar('source', { length: 16 }).notNull(),
		note: varchar('note', { length: 500 }),
		idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull().unique()
	},
	(table) => [
		index('donation_ledger_donor_key_idx').on(table.donorKey),
		index('donation_ledger_created_at_idx').on(table.createdAt),
		index('donation_ledger_user_id_idx').on(table.userId),
		check('donation_ledger_amount_check', sql`${table.amountRub} > 0`)
	]
);

export const subscriptionSettings = pgTable(
	'subscription_settings',
	{
		id: varchar('id', { length: 16 }).primaryKey(),
		pricePerDay: integer('price_per_day').notNull().default(7),
		autoGrantNewUsers: boolean('auto_grant_new_users').notNull().default(false),
		autoGrantDays: integer('auto_grant_days').notNull().default(1),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
		updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' })
	},
	(table) => [
		check(
			'subscription_settings_auto_grant_days_check',
			sql`${table.autoGrantDays} between 1 and 36500`
		)
	]
);

export const subscriptionPriceChanges = pgTable('subscription_price_changes', {
	id: varchar('id', { length: 36 })
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	oldPrice: integer('old_price').notNull(),
	newPrice: integer('new_price').notNull(),
	scope: varchar('scope', { length: 16 }).notNull(),
	adminUserId: text('admin_user_id').references(() => user.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const subscriptionPriceNotices = pgTable(
	'subscription_price_notices',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		priceChangeId: varchar('price_change_id', { length: 36 })
			.notNull()
			.references(() => subscriptionPriceChanges.id, { onDelete: 'cascade' }),
		oldPrice: integer('old_price').notNull(),
		newPrice: integer('new_price').notNull(),
		scope: varchar('scope', { length: 16 }).notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		dismissedAt: timestamp('dismissed_at'),
		dismissedReason: varchar('dismissed_reason', { length: 16 })
	},
	(table) => [
		index('subscription_price_notices_user_idx').on(table.userId, table.dismissedAt),
		uniqueIndex('subscription_price_notices_user_change_idx').on(table.userId, table.priceChangeId)
	]
);

export const sharedClips = pgTable(
	'shared_clips',
	{
		id: varchar('id', { length: 16 }).primaryKey(),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		chapterId: varchar('chapter_id', { length: 128 })
			.notNull()
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		versionId: varchar('version_id', { length: 64 }).notNull().default('default'),
		startSeconds: integer('start_seconds').notNull(),
		endSeconds: integer('end_seconds').notNull(),
		note: varchar('note', { length: 500 }),
		/** Public link is disabled (false) instead of deleting the clip: views are preserved. */
		isPublic: boolean('is_public').notNull().default(true),
		viewsCount: integer('views_count').notNull().default(0),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [
		index('shared_clips_user_idx').on(table.userId),
		index('shared_clips_chapter_idx').on(table.chapterId),
		index('shared_clips_created_at_idx').on(table.createdAt),
		uniqueIndex('shared_clips_owner_unique').on(
			table.userId,
			table.chapterId,
			table.versionId,
			table.startSeconds,
			table.endSeconds
		),
		check(
			'shared_clips_range_check',
			sql`${table.startSeconds} >= 0 AND ${table.endSeconds} > ${table.startSeconds}`
		)
	]
);

export const sharedClipViews = pgTable(
	'shared_clip_views',
	{
		clipId: varchar('clip_id', { length: 16 })
			.notNull()
			.references(() => sharedClips.id, { onDelete: 'cascade' }),
		viewerKey: varchar('viewer_key', { length: 80 }).notNull(),
		viewedOn: date('viewed_on').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.clipId, table.viewerKey, table.viewedOn] }),
		index('shared_clip_views_clip_idx').on(table.clipId)
	]
);

export const notifications = pgTable(
	'notifications',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		kind: varchar('kind', { length: 32 }).notNull().default('new_chapter'),
		chapterId: varchar('chapter_id', { length: 128 }).references(() => chapters.id, {
			onDelete: 'cascade',
			onUpdate: 'cascade'
		}),
		title: varchar('title', { length: 255 }),
		body: text('body'),
		href: varchar('href', { length: 1024 }),
		imageUrl: varchar('image_url', { length: 2048 }),
		dedupeKey: varchar('dedupe_key', { length: 255 }).notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		readAt: timestamp('read_at')
	},
	(t) => [
		uniqueIndex('notifications_user_dedupe_unique').on(t.userId, t.dedupeKey),
		index('notifications_user_created_idx').on(t.userId, t.createdAt),
		index('notifications_user_unread_idx').on(t.userId, t.readAt)
	]
);

export const pushSubscriptions = pgTable(
	'push_subscriptions',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		endpoint: text('endpoint').notNull().unique(),
		p256dh: varchar('p256dh', { length: 255 }).notNull(),
		auth: varchar('auth', { length: 255 }).notNull(),
		userAgent: varchar('user_agent', { length: 512 }),
		deviceKey: varchar('device_key', { length: 128 }),
		/** Per-device delivery setting; the quiet switch must not sync across devices. */
		quiet: boolean('quiet').notNull().default(false),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(t) => [index('push_subscriptions_user_idx').on(t.userId)]
);

export const telegramFileCache = pgTable('telegram_file_cache', {
	cacheKey: varchar('cache_key', { length: 64 }).primaryKey(),
	fileId: text('file_id').notNull(),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	updatedAt: timestamp('updated_at')
		.defaultNow()
		.notNull()
		.$onUpdate(() => new Date())
});

export const telegramDeliveries = pgTable(
	'telegram_deliveries',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		notificationId: varchar('notification_id', { length: 36 })
			.notNull()
			.references(() => notifications.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		chatId: varchar('chat_id', { length: 64 }).notNull(),
		text: text('text').notNull(),
		buttonUrl: varchar('button_url', { length: 2048 }),
		/** Snapshot of `reply_markup.inline_keyboard`; null = legacy row using button_url. */
		buttons: jsonb('buttons').$type<TelegramInlineKeyboard | null>(),
		imageUrl: varchar('image_url', { length: 2048 }),
		disableNotification: boolean('disable_notification').notNull().default(false),
		status: varchar('status', { length: 16 }).notNull().default('pending'),
		attempts: integer('attempts').notNull().default(0),
		nextAttemptAt: timestamp('next_attempt_at').notNull().defaultNow(),
		lastError: text('last_error'),
		sentAt: timestamp('sent_at'),
		/** Telegram message_id returned by sendMessage/sendPhoto; null for legacy or unsent rows. */
		telegramMessageId: bigint('telegram_message_id', { mode: 'number' }),
		/** Durable worker lease: rows claimed for sending carry owner + expiry. */
		leaseOwner: varchar('lease_owner', { length: 64 }),
		leaseExpiresAt: timestamp('lease_expires_at'),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('telegram_deliveries_notification_unique').on(t.notificationId),
		index('telegram_deliveries_queue_idx').on(t.status, t.nextAttemptAt),
		index('telegram_deliveries_lease_idx').on(t.status, t.leaseExpiresAt),
		index('telegram_deliveries_chat_idx').on(t.chatId, t.sentAt)
	]
);

export const telegramMessageDeletions = pgTable(
	'telegram_message_deletions',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		chatId: varchar('chat_id', { length: 64 }).notNull(),
		messageId: bigint('message_id', { mode: 'number' }).notNull(),
		attempts: integer('attempts').notNull().default(0),
		nextAttemptAt: timestamp('next_attempt_at').notNull().defaultNow(),
		lastError: text('last_error'),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('telegram_message_deletions_target_unique').on(t.chatId, t.messageId),
		index('telegram_message_deletions_queue_idx').on(t.nextAttemptAt)
	]
);

export const tonProofNonces = pgTable(
	'ton_proof_nonces',
	{
		nonce: varchar('nonce', { length: 128 }).primaryKey(),
		userId: text('user_id').notNull(),
		expiresAt: timestamp('expires_at').notNull(),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(t) => [index('ton_proof_nonces_expires_idx').on(t.expiresAt)]
);

export const presenceEntries = pgTable(
	'presence_entries',
	{
		key: varchar('key', { length: 200 }).primaryKey(),
		userId: text('user_id'),
		anonymousId: varchar('anonymous_id', { length: 64 }),
		clientId: varchar('client_id', { length: 64 }).notNull(),
		lastSeenAt: timestamp('last_seen_at').notNull(),
		track: jsonb('track').$type<{
			title: string;
			kind: 'chapter' | 'broadcast' | 'clip';
			isPlaying: boolean;
		} | null>(),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(t) => [
		index('presence_entries_last_seen_idx').on(t.lastSeenAt),
		index('presence_entries_user_idx').on(t.userId),
		index('presence_entries_anonymous_idx').on(t.anonymousId)
	]
);

export const driveImportJobs = pgTable(
	'drive_import_jobs',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		folderId: varchar('folder_id', { length: 128 }).notNull(),
		volumeId: varchar('volume_id', { length: 128 }).notNull(),
		bookId: varchar('book_id', { length: 128 }).notNull(),
		status: varchar('status', { length: 16 }).notNull().default('queued'),
		error: text('error'),
		maxBytes: bigint('max_bytes', { mode: 'number' }).notNull(),
		items: jsonb('items').$type<DriveImportJobItem[]>().notNull(),
		leaseOwner: varchar('lease_owner', { length: 64 }),
		leaseExpiresAt: timestamp('lease_expires_at'),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		startedAt: timestamp('started_at'),
		finishedAt: timestamp('finished_at'),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(t) => [
		index('drive_import_jobs_queue_idx').on(t.status, t.createdAt),
		index('drive_import_jobs_owner_idx').on(t.ownerId),
		// At most one queued/running import per owner; concurrent starts race on this index.
		uniqueIndex('drive_import_jobs_active_owner_idx')
			.on(t.ownerId)
			.where(sql`${t.status} in ('queued', 'running')`)
	]
);

export const userPreferences = pgTable('user_preferences', {
	userId: text('user_id')
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	theme: varchar('theme', { length: 16 }),
	sidebarCollapsed: boolean('sidebar_collapsed'),
	seekStep: integer('seek_step'),
	playbackRate: doublePrecision('playback_rate'),
	autoAdvance: boolean('auto_advance'),
	wakeLock: boolean('wake_lock'),
	reduceMotion: boolean('reduce_motion'),
	snowfall: boolean('snowfall'),
	volume: doublePrecision('volume'),
	chapterNotifications: boolean('chapter_notifications').notNull().default(true),
	paymentNotifications: boolean('payment_notifications').notNull().default(true),
	subscriptionExpiryNotifications: boolean('subscription_expiry_notifications')
		.notNull()
		.default(true),
	systemNotifications: boolean('system_notifications').notNull().default(true),
	leaderboardNotifications: boolean('leaderboard_notifications').notNull().default(true),
	proposalNotifications: boolean('proposal_notifications').notNull().default(true),
	broadcastOfficialNotifications: boolean('broadcast_official_notifications')
		.notNull()
		.default(true),
	broadcastCommunityNotifications: boolean('broadcast_community_notifications')
		.notNull()
		.default(true),
	/** @deprecated split into official/community prefs in 0072 */
	broadcastNotifications: boolean('broadcast_notifications').notNull().default(true),
	telegramNotifications: boolean('telegram_notifications').notNull().default(false),
	telegramQuiet: boolean('telegram_quiet').notNull().default(false),
	lastPlayerState: jsonb('last_player_state').$type<LastPlayerState | null>(),
	fieldTimestamps: jsonb('field_timestamps').$type<Record<string, number>>().notNull().default({}),
	updatedAt: timestamp('updated_at')
		.defaultNow()
		.notNull()
		.$onUpdate(() => new Date())
});

export const appErrorLogs = pgTable(
	'app_error_logs',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		source: varchar('source', { length: 16 }).notNull(),
		level: varchar('level', { length: 16 }).notNull().default('error'),
		message: text('message').notNull(),
		stack: text('stack'),
		route: varchar('route', { length: 255 }),
		url: varchar('url', { length: 1024 }),
		method: varchar('method', { length: 16 }),
		status: integer('status'),
		userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
		userAgent: varchar('user_agent', { length: 512 }),
		fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
		occurrences: integer('occurrences').notNull().default(1),
		firstSeenAt: timestamp('first_seen_at').defaultNow().notNull(),
		lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
		resolvedAt: timestamp('resolved_at')
	},
	(table) => [
		uniqueIndex('app_error_logs_fingerprint_idx').on(table.fingerprint),
		index('app_error_logs_resolved_last_seen_idx').on(table.resolvedAt, table.lastSeenAt),
		index('app_error_logs_source_idx').on(table.source)
	]
);

export const mediaAssets = pgTable(
	'media_assets',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		key: text('key').notNull(),
		url: text('url').notNull(),
		type: text('type').notNull(),
		folder: text('folder').notNull(),
		originalName: text('original_name').notNull(),
		mimeType: text('mime_type'),
		sizeBytes: integer('size_bytes').notNull().default(0),
		width: integer('width'),
		height: integer('height'),
		blurhash: text('blurhash'),
		themeColor: varchar('theme_color', { length: 6 }),
		durationSeconds: integer('duration_seconds'),
		contentHash: varchar('content_hash', { length: 64 }),
		alt: text('alt'),
		tags: jsonb('tags').$type<string[]>().notNull().default([]),
		bookId: varchar('book_id', { length: 128 }).references(() => books.id, {
			onDelete: 'set null',
			onUpdate: 'cascade'
		}),
		volumeId: varchar('volume_id', { length: 128 }).references(() => volumes.id, {
			onDelete: 'set null',
			onUpdate: 'cascade'
		}),
		uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(table) => [
		uniqueIndex('media_assets_key_unique').on(table.key),
		index('media_assets_type_folder_created_idx').on(table.type, table.folder, table.createdAt),
		index('media_assets_content_hash_idx').on(table.contentHash),
		index('media_assets_book_id_idx').on(table.bookId),
		index('media_assets_volume_id_idx').on(table.volumeId),
		check('media_assets_type_check', sql`${table.type} in ('image','audio','video','document')`)
	]
);

export const chapterMoments = pgTable(
	'chapter_moments',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).default('default').notNull(),
		title: varchar('title', { length: 255 }).notNull(),
		timestampSeconds: doublePrecision('timestamp_seconds').notNull().default(0),
		illustrationId: varchar('illustration_id', { length: 128 }).references(() => illustrations.id, {
			onDelete: 'set null',
			onUpdate: 'cascade'
		}),
		sortOrder: integer('sort_order').notNull().default(0),
		createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at')
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date())
	},
	(table) => [
		index('chapter_moments_chapter_version_time_idx').on(
			table.chapterId,
			table.versionId,
			table.timestampSeconds
		),
		index('chapter_moments_illustration_idx').on(table.illustrationId)
	]
);

export const momentSubmissions = pgTable(
	'moment_submissions',
	{
		id: varchar('id', { length: 36 })
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.references(() => user.id, { onDelete: 'cascade' })
			.notNull(),
		chapterId: varchar('chapter_id', { length: 128 })
			.references(() => chapters.id, { onDelete: 'cascade', onUpdate: 'cascade' })
			.notNull(),
		versionId: varchar('version_id', { length: 64 }).default('default').notNull(),
		action: varchar('action', { length: 16 }).default('create').notNull(),
		targetMomentId: varchar('target_moment_id', { length: 36 }).references(
			() => chapterMoments.id,
			{
				onDelete: 'set null'
			}
		),
		illustrationId: varchar('illustration_id', { length: 128 }).references(() => illustrations.id, {
			onDelete: 'set null',
			onUpdate: 'cascade'
		}),
		title: varchar('title', { length: 255 }).notNull(),
		timestampSeconds: doublePrecision('timestamp_seconds').notNull().default(0),
		note: text('note'),
		status: varchar('status', { length: 16 }).default('pending').notNull(),
		reviewedBy: text('reviewed_by').references(() => user.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at'),
		reviewComment: text('review_comment'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [
		index('moment_submissions_status_created_idx').on(table.status, table.createdAt),
		index('moment_submissions_user_created_idx').on(table.userId, table.createdAt),
		check('moment_submissions_action_check', sql`${table.action} in ('create','update')`),
		check(
			'moment_submissions_status_check',
			sql`${table.status} in ('pending','approved','rejected')`
		)
	]
);

export * from '$lib/server/db/auth.schema';
