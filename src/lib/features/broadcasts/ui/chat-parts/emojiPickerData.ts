import type {
	BroadcastGif,
	BroadcastGifPack,
	BroadcastSticker,
	BroadcastStickerPack
} from '$lib/entities/broadcast';

export interface EmojiEntry {
	emoji: string;
	keywords: string;
}

export interface EmojiGroup {
	id: string;
	label: string;
	icon: string;
	entries: EmojiEntry[];
}

export const EMOJI_PICKER_TABS = ['emoji', 'stickers', 'gifs'] as const;
export type EmojiPickerTab = (typeof EMOJI_PICKER_TABS)[number];

export const EMOJI_PICKER_TAB_LABELS: Record<EmojiPickerTab, string> = {
	emoji: 'Эмодзи',
	stickers: 'Стикеры',
	gifs: 'GIF'
};

const EMOJI_PICKER_SEARCH_TEXT: Record<EmojiPickerTab, string> = {
	emoji: 'Поиск эмодзи',
	stickers: 'Поиск стикеров',
	gifs: 'Поиск GIF'
};

const EMOJI_PICKER_DIALOG_LABELS: Record<EmojiPickerTab, string> = {
	emoji: 'Выбор эмодзи',
	stickers: 'Выбор стикера',
	gifs: 'Выбор GIF'
};

export function emojiPickerSearchPlaceholder(tab: EmojiPickerTab): string {
	return EMOJI_PICKER_SEARCH_TEXT[tab];
}

export function emojiPickerDialogLabel(tab: EmojiPickerTab): string {
	return EMOJI_PICKER_DIALOG_LABELS[tab];
}

export function emojiPickerListClass(inline: boolean): string {
	return `overflow-y-auto overscroll-contain pr-0.5 ${inline ? 'min-h-0 flex-1' : 'max-h-64'}`;
}

export function scrollPickerListTo(listEl: HTMLElement | null, target: HTMLElement | null): void {
	if (!listEl || !target) return;
	const top =
		target.getBoundingClientRect().top - listEl.getBoundingClientRect().top + listEl.scrollTop;
	listEl.scrollTo({ top: Math.max(0, top - 2), behavior: 'smooth' });
}

export const EMOJI_GROUPS: EmojiGroup[] = [
	{
		id: 'faces',
		label: 'Смайлы',
		icon: '😀',
		entries: [
			['😀', 'улыбка smile веселый'],
			['😃', 'улыбка smile'],
			['😄', 'смех smile'],
			['😁', 'ухмылка grin'],
			['😆', 'смех laugh'],
			['😅', 'смех пот sweat'],
			['🤣', 'ржу roll'],
			['😂', 'слезы laugh'],
			['🙂', 'slight smile'],
			['🙃', 'перевернутая улыбка'],
			['😉', 'подмигивание wink'],
			['😊', 'милость'],
			['😍', 'влюбленность love'],
			['🥰', 'любовь'],
			['😘', 'поцелуй'],
			['😗', 'поцелуй'],
			['😎', 'очки cool'],
			['🤩', 'звезды wow'],
			['🤔', 'думаю think'],
			['🤨', 'сомнение'],
			['😐', 'нейтрально'],
			['😑', 'без эмоций'],
			['🙄', 'закатывает глаза'],
			['😏', 'ухмылка'],
			['😒', 'неуверенность'],
			['😢', 'слеза sad'],
			['😭', 'плач cry'],
			['😤', 'пар'],
			['😡', 'злость'],
			['🤯', 'взрыв мозга'],
			['🥳', 'праздник party'],
			['🤝', 'рукопожатие']
		].map(([emoji, keywords]) => ({ emoji, keywords }))
	},
	{
		id: 'gestures',
		label: 'Жесты',
		icon: '👍',
		entries: [
			['👍', 'палец вверх лайк like'],
			['👎', 'палец вниз дизлайк'],
			['👏', 'аплодисменты'],
			['🙌', 'руки'],
			['🤲', 'ладони'],
			['👌', 'ок'],
			['✌️', 'мир'],
			['🤞', 'удача'],
			['🤟', 'класс'],
			['🤘', 'рок'],
			['🗣️', 'говорит'],
			['👋', 'привет hello'],
			['🙏', 'спасибо'],
			['💪', 'сила'],
			['👊', 'кулак'],
			['🫶', 'сердце руками'],
			['🫡', 'приветствие'],
			['✊', 'кулак'],
			['🤛', 'кулак влево'],
			['🤜', 'кулак вправо'],
			['👉', 'указывает'],
			['👈', 'указывает влево']
		].map(([emoji, keywords]) => ({ emoji, keywords }))
	},
	{
		id: 'symbols',
		label: 'Символы',
		icon: '❤️',
		entries: [
			['❤️', 'сердце love'],
			['🧡', 'сердце оранжевое'],
			['💛', 'сердце желтое'],
			['💚', 'сердце зеленое'],
			['💙', 'сердце синее'],
			['💜', 'сердце фиолетовое'],
			['🖤', 'сердце черное'],
			['💔', 'разбитое сердце'],
			['🔥', 'огонь fire'],
			['✨', 'искры stars'],
			['🎉', 'праздник'],
			['🎊', 'конфетти'],
			['👑', 'корона'],
			['💯', '100'],
			['⭐', 'звезда'],
			['🌟', 'звезда'],
			['⚡', 'молния'],
			['💥', 'взрыв'],
			['☀️', 'солнце'],
			['🌙', 'луна'],
			['🌈', 'радуга'],
			['🍀', 'удача'],
			['🌹', 'роза'],
			['🎵', 'музыка'],
			['🎧', 'наушники'],
			['🎮', 'игра'],
			['📚', 'книги'],
			['📖', 'книга'],
			['☕', 'кофе'],
			['🍕', 'пицца'],
			['🍰', 'торт'],
			['🎂', 'день рождения']
		].map(([emoji, keywords]) => ({ emoji, keywords }))
	}
];
function uniqueEmojiEntries(groups: readonly EmojiGroup[]): EmojiEntry[] {
	const seen = new Set<string>();
	const out: EmojiEntry[] = [];
	for (const group of groups) {
		for (const entry of group.entries) {
			if (seen.has(entry.emoji)) continue;
			seen.add(entry.emoji);
			out.push(entry);
		}
	}
	return out;
}

const ALL_EMOJI_ENTRIES = uniqueEmojiEntries(EMOJI_GROUPS);

export function searchEmojiEntries(query: string): EmojiEntry[] {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	return ALL_EMOJI_ENTRIES.filter(
		(entry) => entry.emoji.includes(q) || entry.keywords.toLowerCase().includes(q)
	);
}

export interface StickerPickerEntry {
	pack: BroadcastStickerPack;
	sticker: BroadcastSticker;
}

export interface GifPickerEntry {
	pack: BroadcastGifPack;
	gif: BroadcastGif;
}

export function stickerPickerEntries(
	stickerPacks: readonly BroadcastStickerPack[]
): StickerPickerEntry[] {
	return stickerPacks.flatMap((pack) => pack.stickers.map((sticker) => ({ pack, sticker })));
}

export function gifPickerEntries(gifPacks: readonly BroadcastGifPack[]): GifPickerEntry[] {
	return gifPacks.flatMap((pack) => pack.gifs.map((gif) => ({ pack, gif })));
}

export function searchStickerEntries(
	entries: readonly StickerPickerEntry[],
	query: string
): StickerPickerEntry[] {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	return entries.filter(
		({ pack, sticker }) =>
			pack.title.toLowerCase().includes(q) ||
			(sticker.emoji ?? '').toLowerCase().includes(q) ||
			sticker.mediaType.toLowerCase().includes(q)
	);
}

export function searchGifEntries(
	entries: readonly GifPickerEntry[],
	query: string
): GifPickerEntry[] {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	return entries.filter(
		({ pack, gif }) => pack.title.toLowerCase().includes(q) || gif.title.toLowerCase().includes(q)
	);
}

function recentAssetEntries<T>(
	entries: readonly T[],
	recentIds: readonly string[],
	getId: (entry: T) => string
): T[] {
	const out: T[] = [];
	for (const id of recentIds) {
		const found = entries.find((entry) => getId(entry) === id);
		if (found && !out.includes(found)) out.push(found);
	}
	return out;
}

export function recentStickerEntries(
	entries: readonly StickerPickerEntry[],
	recentIds: readonly string[]
): StickerPickerEntry[] {
	return recentAssetEntries(entries, recentIds, (entry) => entry.sticker.id);
}

export function recentGifEntries(
	entries: readonly GifPickerEntry[],
	recentIds: readonly string[]
): GifPickerEntry[] {
	return recentAssetEntries(entries, recentIds, (entry) => entry.gif.id);
}
