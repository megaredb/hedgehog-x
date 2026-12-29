import { strings } from '$lib/shared/constants';
import {
	normalizeBroadcastPlaybackRate,
	type ChatSubscriptionStatus
} from '$lib/entities/broadcast/domain';
import type { BroadcastChatGif, BroadcastChatSticker } from '$lib/entities/broadcast/chat-assets';

export interface BroadcastChatRowMessage {
	id: string;
	userId: string | null;
	name: string;
	role?: string;
	avatar: string | null;
	body: string;
	createdAt: Date | string;
	offsetSeconds: number;
	replyToId?: string | null;
	replyToName?: string | null;
	replyToBody?: string | null;
	linkUrl?: string | null;
	linkTitle?: string | null;
	linkDescription?: string | null;
	linkImage?: string | null;
	taggedIllustrationIds?: string[];
	taggedMomentKeys?: string[];
	editedAt?: Date | string | null;
	sticker?: BroadcastChatSticker | null;
	gif?: BroadcastChatGif | null;
	subscription?: 'none' | 'active' | 'lifetime';
	reactions?: Record<string, number>;
	myReaction?: string | null;
}

/** Lifetime is a Premium tier only while the subscription itself is active. */
export function chatSubscriptionStatus(
	summary: { active?: boolean; isLifetime?: boolean } | null | undefined
): ChatSubscriptionStatus {
	if (!summary?.active) return 'none';
	return summary.isLifetime ? 'lifetime' : 'active';
}

export interface ChatMentionSegment {
	text: string;
	mention: boolean;
}

export function splitMentions(text: string, pattern: RegExp | null): ChatMentionSegment[] {
	if (!text) return [{ text: '', mention: false }];
	if (!pattern) return [{ text, mention: false }];
	const parts: ChatMentionSegment[] = [];
	let last = 0;
	for (const match of text.matchAll(pattern)) {
		const index = match.index ?? 0;
		if (index > last) parts.push({ text: text.slice(last, index), mention: false });
		parts.push({ text: match[0], mention: true });
		last = index + match[0].length;
	}
	if (last < text.length) parts.push({ text: text.slice(last), mention: false });
	return parts;
}

export function linkFromText(text: string): string | null {
	return text.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
}

export function displayBody(body: string): string {
	const messageBody = body || strings.helpers.chatIllustrationsFallback;
	const link = linkFromText(messageBody);
	return link ? body.replace(link, '').trim() : body;
}

export function linkLabel(raw: string): { host: string; path: string } {
	try {
		const url = new URL(raw);
		return {
			host: url.hostname.replace(/^www\./, ''),
			path: url.pathname === '/' ? '' : url.pathname
		};
	} catch {
		return { host: raw, path: '' };
	}
}

export function reactionOptions(message: { reactions?: Record<string, number> | null }): string[] {
	const order = ['👍', '❤️', '🔥', '😂'];
	return [...order].sort((a, b) => (message.reactions?.[b] ?? 0) - (message.reactions?.[a] ?? 0));
}

export type ChatTimestamp = Date | string;

function chatTimestampMs(value: ChatTimestamp | null | undefined): number | null {
	if (value === null || value === undefined) return null;
	const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
	return Number.isFinite(ms) ? ms : null;
}

/**
 * Program second (`floor`) of a chat event relative to `broadcast.startedAt`.
 * This is wall-clock program time, not the item-local `offsetSeconds` saved with
 * host messages. Returns null when the timestamp cannot be computed.
 */
export function chatProgramSeconds(
	createdAt: ChatTimestamp | null | undefined,
	startedAt: ChatTimestamp | null | undefined
): number | null {
	const createdMs = chatTimestampMs(createdAt);
	const startedMs = chatTimestampMs(startedAt);
	if (createdMs === null || startedMs === null) return null;
	return Math.max(0, Math.floor((createdMs - startedMs) / 1000));
}

/**
 * A recorded message is visible in replay once its program second has been reached.
 * Without usable timestamps the message stays visible (never hide history silently).
 */
export function isChatMessageVisibleAtProgramTime(
	message: { createdAt: ChatTimestamp },
	startedAt: ChatTimestamp | null | undefined,
	programTimeSeconds: number
): boolean {
	if (!Number.isFinite(programTimeSeconds)) return true;
	const messageSeconds = chatProgramSeconds(message.createdAt, startedAt);
	if (messageSeconds === null) return true;
	return messageSeconds <= Math.max(0, programTimeSeconds);
}

export function filterChatMessagesAtProgramTime<T extends { createdAt: ChatTimestamp }>(
	messages: readonly T[],
	startedAt: ChatTimestamp | null | undefined,
	programTimeSeconds: number
): T[] {
	return messages.filter((message) =>
		isChatMessageVisibleAtProgramTime(message, startedAt, programTimeSeconds)
	);
}

/**
 * Exclusive upper bound for `broadcast_reactions.created_at` at a replay
 * program second: reactions whose floor program second is <= programTime count.
 */
export function chatReactionCutoff(
	startedAt: ChatTimestamp | null | undefined,
	programTimeSeconds: number
): Date | null {
	const startedMs = chatTimestampMs(startedAt);
	if (startedMs === null || !Number.isFinite(programTimeSeconds)) return null;
	const program = Math.max(0, Math.floor(programTimeSeconds));
	return new Date(startedMs + (program + 1) * 1000);
}

/** Minimal shape of a persisted pin/unpin event used to reconstruct replay pins. */
export interface ChatPinEventLike {
	id?: string | number;
	messageId?: string | null;
	action: string;
	createdAt: ChatTimestamp;
}

/**
 * Reconstructs which message was pinned at a replay program second from the
 * pin/unpin journal. Returns `hasEvent: false` when no event is visible yet so
 * callers can fall back to the legacy current-pin field.
 */
export function resolvePinnedMessageIdAtProgramTime(
	events: readonly ChatPinEventLike[],
	startedAt: ChatTimestamp | null | undefined,
	programTimeSeconds: number
): { hasEvent: boolean; messageId: string | null } {
	const cutoff = chatReactionCutoff(startedAt, programTimeSeconds);
	if (!cutoff) return { hasEvent: false, messageId: null };
	let latest: ChatPinEventLike | null = null;
	let latestMs = -Infinity;
	for (const event of events) {
		const ms = chatTimestampMs(event.createdAt);
		if (ms === null || ms >= cutoff.getTime()) continue;
		if (
			ms > latestMs ||
			(ms === latestMs && latest && String(event.id ?? '') > String(latest.id ?? ''))
		) {
			latest = event;
			latestMs = ms;
		}
	}
	if (!latest) return { hasEvent: false, messageId: null };
	return {
		hasEvent: true,
		messageId: latest.action === 'unpin' ? null : (latest.messageId ?? null)
	};
}

/** Display time for a recorded message: program time, legacy offset as fallback. */
export function chatMessageProgramSeconds(
	message: { createdAt: ChatTimestamp; offsetSeconds?: number | null },
	startedAt: ChatTimestamp | null | undefined
): number | null {
	const program = chatProgramSeconds(message.createdAt, startedAt);
	if (program !== null) return program;
	const offset = Number(message.offsetSeconds);
	return Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : null;
}

export interface ChatMessageTimingSegment {
	programStartSeconds: number;
	programEndSeconds: number;
	audioStartSeconds: number;
	audioEndSeconds: number;
	playbackRate?: number;
	item: { title: string };
}

export interface ChatMessageTiming {
	programSeconds: number;
	audioSeconds: number | null;
	itemTitle: string | null;
}

/**
 * Program time plus the chapter audio position for a recorded message.
 * Gaps in the program map keep the program time and leave the audio position null.
 */
export function resolveChatMessageTiming(
	message: { createdAt: ChatTimestamp; offsetSeconds?: number | null },
	startedAt: ChatTimestamp | null | undefined,
	segments: readonly ChatMessageTimingSegment[] | null | undefined
): ChatMessageTiming | null {
	const programSeconds = chatMessageProgramSeconds(message, startedAt);
	if (programSeconds === null) return null;
	const segment = segments?.find(
		(candidate) =>
			programSeconds >= candidate.programStartSeconds &&
			programSeconds < candidate.programEndSeconds
	);
	if (!segment) return { programSeconds, audioSeconds: null, itemTitle: null };
	const rate = normalizeBroadcastPlaybackRate(segment.playbackRate);
	const audioSeconds = Math.max(
		segment.audioStartSeconds,
		Math.min(
			segment.audioEndSeconds,
			segment.audioStartSeconds + (programSeconds - segment.programStartSeconds) * rate
		)
	);
	return { programSeconds, audioSeconds, itemTitle: segment.item.title };
}
