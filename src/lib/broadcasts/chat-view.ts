import strings from '$lib/constants/strings';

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
	subscription?: 'none' | 'active' | 'lifetime';
	reactions?: Record<string, number>;
	myReaction?: string | null;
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
