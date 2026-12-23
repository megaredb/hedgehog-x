<script lang="ts">
	import { Clapperboard, Clock, Smile, Sticker, X } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import type { BroadcastGifPack, BroadcastStickerPack } from '$lib/entities/broadcast';
	import BroadcastStickerMedia from '$lib/features/broadcasts/ui/BroadcastStickerMedia.svelte';

	interface Props {
		onPick: (emoji: string) => void;
		onClose: () => void;
		recentEmojis?: string[];
		stickerPacks?: BroadcastStickerPack[];
		gifPacks?: BroadcastGifPack[];
		onSendSticker?: (id: string) => void | Promise<boolean | void>;
		onSendGif?: (id: string) => void | Promise<boolean | void>;
		recentStickerIds?: string[];
		recentGifIds?: string[];
		inline?: boolean;
	}

	let {
		onPick,
		onClose,
		recentEmojis = [],
		stickerPacks = [],
		gifPacks = [],
		onSendSticker,
		onSendGif,
		recentStickerIds = [],
		recentGifIds = [],
		inline = false
	}: Props = $props();

	type EmojiEntry = { emoji: string; keywords: string };
	const groups: { id: string; label: string; icon: string; entries: EmojiEntry[] }[] = [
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

	let query = $state('');
	let activeGroup = $state('faces');
	let activeTab = $state<'emoji' | 'stickers' | 'gifs'>('emoji');
	let activeStickerPackId = $state<string | null>(null);
	let activeGifPackId = $state<string | null>(null);
	let sendingAssetId = $state<string | null>(null);
	let assetError = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);
	let emojiListEl = $state<HTMLDivElement | null>(null);
	let stickerListEl = $state<HTMLDivElement | null>(null);
	let gifListEl = $state<HTMLDivElement | null>(null);

	const allEntries = $derived(
		[...new Set(groups.flatMap((group) => group.entries.map((entry) => entry.emoji)))].map(
			(emoji) => groups.flatMap((group) => group.entries).find((entry) => entry.emoji === emoji)!
		)
	);
	const visibleBySearch = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		return allEntries.filter(
			(entry) => entry.emoji.includes(q) || entry.keywords.toLowerCase().includes(q)
		);
	});
	const showRecents = $derived(!query.trim() && recentEmojis.length > 0);
	const stickerEntries = $derived(
		stickerPacks.flatMap((pack) => pack.stickers.map((sticker) => ({ pack, sticker })))
	);
	const gifEntries = $derived(gifPacks.flatMap((pack) => pack.gifs.map((gif) => ({ pack, gif }))));
	const recentStickers = $derived.by(() => {
		const out: typeof stickerEntries = [];
		for (const id of recentStickerIds) {
			const found = stickerEntries.find((entry) => entry.sticker.id === id);
			if (found && !out.includes(found)) out.push(found);
		}
		return out;
	});
	const recentGifs = $derived.by(() => {
		const out: typeof gifEntries = [];
		for (const id of recentGifIds) {
			const found = gifEntries.find((entry) => entry.gif.id === id);
			if (found && !out.includes(found)) out.push(found);
		}
		return out;
	});
	const searchStickers = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		return stickerEntries.filter(
			({ pack, sticker }) =>
				pack.title.toLowerCase().includes(q) ||
				(sticker.emoji ?? '').toLowerCase().includes(q) ||
				sticker.mediaType.toLowerCase().includes(q)
		);
	});
	const searchGifs = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		return gifEntries.filter(
			({ pack, gif }) => pack.title.toLowerCase().includes(q) || gif.title.toLowerCase().includes(q)
		);
	});

	function stickerPackCover(pack: BroadcastStickerPack) {
		return (
			pack.stickers.find((sticker) => sticker.id === pack.coverStickerId) ??
			pack.stickers.find((sticker) => sticker.isActive) ??
			pack.stickers[0] ??
			null
		);
	}

	function gifPackCover(pack: BroadcastGifPack) {
		return (
			pack.gifs.find((gif) => gif.id === pack.coverGifId) ??
			pack.gifs.find((gif) => gif.isActive) ??
			pack.gifs[0] ??
			null
		);
	}

	function scrollToSection(listEl: HTMLDivElement | null, target: HTMLElement | null) {
		if (!listEl || !target) return;
		const top =
			target.getBoundingClientRect().top - listEl.getBoundingClientRect().top + listEl.scrollTop;
		listEl.scrollTo({ top: Math.max(0, top - 2), behavior: 'smooth' });
	}

	function jumpToEmojiCategory(id: string) {
		activeGroup = id;
		scrollToSection(
			emojiListEl,
			emojiListEl?.querySelector<HTMLElement>(`[data-emoji-category="${id}"]`) ?? null
		);
	}

	function jumpToStickerPack(id: string) {
		activeStickerPackId = id;
		scrollToSection(
			stickerListEl,
			stickerListEl?.querySelector<HTMLElement>(`[data-sticker-pack="${id}"]`) ?? null
		);
	}

	function jumpToGifPack(id: string) {
		activeGifPackId = id;
		scrollToSection(
			gifListEl,
			gifListEl?.querySelector<HTMLElement>(`[data-gif-pack="${id}"]`) ?? null
		);
	}

	const TAB_STORAGE_KEY = 'hedgehog:broadcast:picker-tab';

	onMount(() => {
		try {
			const saved = localStorage.getItem(TAB_STORAGE_KEY);
			if (saved === 'emoji' || saved === 'stickers' || saved === 'gifs') {
				activeTab = saved;
				activeStickerPackId = saved === 'stickers' ? (stickerPacks[0]?.id ?? null) : null;
				activeGifPackId = saved === 'gifs' ? (gifPacks[0]?.id ?? null) : null;
			}
		} catch {
			// Tab persistence is optional.
		}
		if (!inline) void inputEl?.focus();
	});

	function pick(emoji: string) {
		onPick(emoji);
	}

	function selectTab(tab: 'emoji' | 'stickers' | 'gifs') {
		activeTab = tab;
		try {
			localStorage.setItem(TAB_STORAGE_KEY, tab);
		} catch {
			// Tab persistence is optional.
		}
		query = '';
		assetError = '';
		activeStickerPackId = tab === 'stickers' ? (stickerPacks[0]?.id ?? null) : null;
		activeGifPackId = tab === 'gifs' ? (gifPacks[0]?.id ?? null) : null;
	}

	async function sendSticker(id: string) {
		if (sendingAssetId) return;
		sendingAssetId = id;
		assetError = '';
		try {
			const ok = await onSendSticker?.(id);
			if (ok === false) assetError = 'Не удалось отправить стикер';
			else onClose();
		} finally {
			sendingAssetId = null;
		}
	}

	async function sendGif(id: string) {
		if (sendingAssetId) return;
		sendingAssetId = id;
		assetError = '';
		try {
			const ok = await onSendGif?.(id);
			if (ok === false) assetError = 'Не удалось отправить GIF';
			else onClose();
		} finally {
			sendingAssetId = null;
		}
	}
</script>

<div
	class={inline
		? 'flex min-h-0 flex-1 flex-col p-3 text-popover-foreground'
		: 'w-80 rounded-xl border border-border/70 bg-popover p-2 text-popover-foreground shadow-2xl'}
	role="dialog"
	aria-label={activeTab === 'emoji'
		? 'Выбор эмодзи'
		: activeTab === 'stickers'
			? 'Выбор стикера'
			: 'Выбор GIF'}
>
	<div class="mb-2 flex items-center gap-1.5">
		{#if activeTab === 'emoji'}<Smile
				class="h-4 w-4 shrink-0 text-muted-foreground"
			/>{:else if activeTab === 'stickers'}<Sticker
				class="h-4 w-4 shrink-0 text-muted-foreground"
			/>{:else}<Clapperboard class="h-4 w-4 shrink-0 text-muted-foreground" />{/if}
		<input
			bind:this={inputEl}
			bind:value={query}
			type="search"
			placeholder={activeTab === 'emoji'
				? 'Поиск эмодзи'
				: activeTab === 'stickers'
					? 'Поиск стикеров'
					: 'Поиск GIF'}
			class="h-8 min-w-0 flex-1 rounded-lg bg-muted/70 px-2 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
			aria-label={activeTab === 'emoji'
				? 'Поиск эмодзи'
				: activeTab === 'stickers'
					? 'Поиск стикеров'
					: 'Поиск GIF'}
			oninput={() => {
				if (activeTab === 'emoji' && emojiListEl) emojiListEl.scrollTop = 0;
				if (activeTab === 'stickers' && stickerListEl) stickerListEl.scrollTop = 0;
				if (activeTab === 'gifs' && gifListEl) gifListEl.scrollTop = 0;
			}}
		/>
		<button
			type="button"
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onClose}
			aria-label="Закрыть выбор эмодзи"><X class="h-3.5 w-3.5" /></button
		>
	</div>
	{#if activeTab === 'emoji'}
		{#if !query.trim()}
			<div class="mb-2 flex items-center gap-1">
				{#each groups as group (group.id)}
					<button
						type="button"
						class="flex h-8 flex-1 items-center justify-center rounded-lg text-base transition {activeGroup ===
						group.id
							? 'bg-muted'
							: 'opacity-60 hover:bg-muted hover:opacity-100'}"
						onclick={() => jumpToEmojiCategory(group.id)}
						aria-label={group.label}
						aria-pressed={activeGroup === group.id}>{group.icon}</button
					>
				{/each}
			</div>
		{/if}
		<div
			bind:this={emojiListEl}
			class="overflow-y-auto overscroll-contain pr-0.5 {inline ? 'min-h-0 flex-1' : 'max-h-64'}"
		>
			{#if query.trim()}
				{#if visibleBySearch.length === 0}
					<p class="py-6 text-center text-xs text-muted-foreground">Ничего не найдено</p>
				{:else}
					<div class="grid grid-cols-8 gap-0.5">
						{#each visibleBySearch as entry (entry.emoji)}
							<button
								type="button"
								class="flex h-8 items-center justify-center rounded-md text-lg transition hover:bg-muted"
								onclick={() => pick(entry.emoji)}
								aria-label={entry.emoji}>{entry.emoji}</button
							>
						{/each}
					</div>
				{/if}
			{:else}
				{#if showRecents}
					<p
						class="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-muted-foreground"
					>
						<Clock class="h-3 w-3" /> Недавние
					</p>
					<div class="mb-2 grid grid-cols-8 gap-0.5" data-slot="recent-emojis">
						{#each recentEmojis as emoji (emoji)}
							<button
								type="button"
								class="flex h-8 items-center justify-center rounded-md text-lg transition hover:bg-muted"
								onclick={() => pick(emoji)}
								aria-label={emoji}>{emoji}</button
							>
						{/each}
					</div>
				{/if}
				{#each groups as group (group.id)}
					<section class="mb-3 last:mb-0" data-emoji-category={group.id}>
						<p class="mb-1 px-1 text-[10px] font-semibold text-muted-foreground">
							{group.label}
						</p>
						<div class="grid grid-cols-8 gap-0.5">
							{#each group.entries as entry (entry.emoji)}
								<button
									type="button"
									class="flex h-8 items-center justify-center rounded-md text-lg transition hover:bg-muted"
									onclick={() => pick(entry.emoji)}
									aria-label={entry.emoji}>{entry.emoji}</button
								>
							{/each}
						</div>
					</section>
				{/each}
			{/if}
		</div>
	{:else if activeTab === 'stickers'}
		{#if !query.trim() && stickerPacks.length > 0}
			<div class="mb-2 flex flex-wrap gap-1.5" data-slot="sticker-pack-icons">
				{#each stickerPacks as pack (pack.id)}
					{@const cover = stickerPackCover(pack)}
					<button
						type="button"
						class="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border transition {activeStickerPackId ===
						pack.id
							? 'border-primary bg-primary/15'
							: 'border-border/60 hover:bg-muted'}"
						onclick={() => jumpToStickerPack(pack.id)}
						aria-label="Набор «{pack.title}»"
						title={pack.title}
						aria-pressed={activeStickerPackId === pack.id}
					>
						{#if cover}
							<BroadcastStickerMedia
								mediaUrl={cover.mediaUrl}
								mediaType={cover.mediaType}
								alt=""
								class="h-9 w-9 object-contain"
							/>
						{:else}<Sticker class="h-4 w-4 text-muted-foreground" />{/if}
					</button>
				{/each}
			</div>
		{/if}
		<div
			bind:this={stickerListEl}
			class="overflow-y-auto overscroll-contain pr-0.5 {inline ? 'min-h-0 flex-1' : 'max-h-64'}"
		>
			{#if query.trim()}
				{#if searchStickers.length === 0}
					<p class="py-6 text-center text-xs text-muted-foreground">Ничего не найдено</p>
				{:else}
					<p class="mb-1 px-1 text-[10px] font-semibold text-muted-foreground">Результаты поиска</p>
					<div class="grid grid-cols-4 gap-1" data-slot="sticker-search-results">
						{#each searchStickers as entry (entry.sticker.id)}
							<button
								type="button"
								class="flex h-16 items-center justify-center rounded-lg transition hover:bg-muted disabled:opacity-50"
								onclick={() => void sendSticker(entry.sticker.id)}
								disabled={sendingAssetId !== null}
								aria-label="Стикер «{entry.pack.title}»"
								><BroadcastStickerMedia
									mediaUrl={entry.sticker.mediaUrl}
									mediaType={entry.sticker.mediaType}
									alt={entry.pack.title}
									class="h-16 w-16 object-contain"
								/>
							</button>
						{/each}
					</div>
				{/if}
			{:else if stickerPacks.length === 0}
				<p class="py-6 text-center text-xs text-muted-foreground">Стикеры пока не настроены</p>
			{:else}
				{#if recentStickers.length > 0}
					<p
						class="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-muted-foreground"
					>
						<Clock class="h-3 w-3" /> Недавние
					</p>
					<div class="mb-3 grid grid-cols-4 gap-1" data-slot="recent-stickers">
						{#each recentStickers as entry (entry.sticker.id)}
							<button
								type="button"
								class="flex h-16 items-center justify-center rounded-lg transition hover:bg-muted disabled:opacity-50"
								onclick={() => void sendSticker(entry.sticker.id)}
								disabled={sendingAssetId !== null}
								aria-label="Стикер «{entry.pack.title}»"
								><BroadcastStickerMedia
									mediaUrl={entry.sticker.mediaUrl}
									mediaType={entry.sticker.mediaType}
									alt={entry.pack.title}
									class="h-16 w-16 object-contain"
								/>
							</button>
						{/each}
					</div>
				{/if}
				{#each stickerPacks as pack (pack.id)}
					<section class="mb-4 last:mb-0" data-sticker-pack={pack.id}>
						<div class="mb-1.5 flex items-center gap-1.5 px-1">
							<h3 class="truncate text-[11px] font-semibold">{pack.title}</h3>
							<span class="text-[9px] text-muted-foreground">{pack.stickers.length} шт.</span>
						</div>
						{#if pack.stickers.length === 0}
							<p class="py-3 text-center text-[10px] text-muted-foreground">
								В наборе пока нет стикеров
							</p>
						{:else}
							<div class="grid grid-cols-4 gap-1">
								{#each pack.stickers as sticker (sticker.id)}
									<button
										type="button"
										class="flex h-16 items-center justify-center rounded-lg transition hover:bg-muted disabled:opacity-50"
										onclick={() => void sendSticker(sticker.id)}
										disabled={sendingAssetId !== null}
										aria-label="Стикер «{pack.title}»"
										><BroadcastStickerMedia
											mediaUrl={sticker.mediaUrl}
											mediaType={sticker.mediaType}
											alt={pack.title}
											class="h-16 w-16 object-contain"
										/>
									</button>
								{/each}
							</div>
						{/if}
					</section>
				{/each}
			{/if}
			{#if assetError}<p class="mt-1 px-1 text-[10px] text-destructive" role="alert">
					{assetError}
				</p>{/if}
		</div>
	{:else}
		{#if !query.trim() && gifPacks.length > 0}
			<div class="mb-2 flex flex-wrap gap-1.5" data-slot="gif-pack-icons">
				{#each gifPacks as pack (pack.id)}
					{@const cover = gifPackCover(pack)}
					<button
						type="button"
						class="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border transition {activeGifPackId ===
						pack.id
							? 'border-primary bg-primary/15'
							: 'border-border/60 hover:bg-muted'}"
						onclick={() => jumpToGifPack(pack.id)}
						aria-label="Набор «{pack.title}»"
						title={pack.title}
						aria-pressed={activeGifPackId === pack.id}
					>
						{#if cover}
							<video
								src={cover.mediaUrl}
								class="h-9 w-9 object-cover"
								autoplay
								loop
								muted
								playsinline
							></video>
						{:else}<Clapperboard class="h-4 w-4 text-muted-foreground" />{/if}
					</button>
				{/each}
			</div>
		{/if}
		<div
			bind:this={gifListEl}
			class="overflow-y-auto overscroll-contain pr-0.5 {inline ? 'min-h-0 flex-1' : 'max-h-64'}"
		>
			{#if query.trim()}
				{#if searchGifs.length === 0}
					<p class="py-6 text-center text-xs text-muted-foreground">Ничего не найдено</p>
				{:else}
					<p class="mb-1 px-1 text-[10px] font-semibold text-muted-foreground">Результаты поиска</p>
					<div class="grid grid-cols-2 gap-1.5" data-slot="gif-search-results">
						{#each searchGifs as entry (entry.gif.id)}
							<button
								type="button"
								class="overflow-hidden rounded-lg border border-border/60 text-left transition hover:opacity-85 disabled:opacity-50"
								onclick={() => void sendGif(entry.gif.id)}
								disabled={sendingAssetId !== null}
								aria-label="GIF «{entry.gif.title}»"
							>
								<video
									src={entry.gif.mediaUrl}
									class="h-24 w-full object-cover"
									autoplay
									loop
									muted
									playsinline
								></video>
								<span class="block truncate px-1.5 py-1 text-[9px] text-muted-foreground"
									>{entry.gif.title}</span
								>
							</button>
						{/each}
					</div>
				{/if}
			{:else if gifPacks.length === 0}
				<p class="py-6 text-center text-xs text-muted-foreground">GIF пока не настроены</p>
			{:else}
				{#if recentGifs.length > 0}
					<p
						class="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-muted-foreground"
					>
						<Clock class="h-3 w-3" /> Недавние
					</p>
					<div class="mb-3 grid grid-cols-2 gap-1.5" data-slot="recent-gifs">
						{#each recentGifs as entry (entry.gif.id)}
							<button
								type="button"
								class="overflow-hidden rounded-lg border border-border/60 text-left transition hover:opacity-85 disabled:opacity-50"
								onclick={() => void sendGif(entry.gif.id)}
								disabled={sendingAssetId !== null}
								aria-label="GIF «{entry.gif.title}»"
							>
								<video
									src={entry.gif.mediaUrl}
									class="h-24 w-full object-cover"
									autoplay
									loop
									muted
									playsinline
								></video>
								<span class="block truncate px-1.5 py-1 text-[9px] text-muted-foreground"
									>{entry.gif.title}</span
								>
							</button>
						{/each}
					</div>
				{/if}
				{#each gifPacks as pack (pack.id)}
					<section class="mb-4 last:mb-0" data-gif-pack={pack.id}>
						<div class="mb-1.5 flex items-center gap-1.5 px-1">
							<h3 class="truncate text-[11px] font-semibold">{pack.title}</h3>
							<span class="text-[9px] text-muted-foreground">{pack.gifs.length} шт.</span>
						</div>
						{#if pack.gifs.length === 0}
							<p class="py-3 text-center text-[10px] text-muted-foreground">
								В наборе пока нет GIF
							</p>
						{:else}
							<div class="grid grid-cols-2 gap-1.5">
								{#each pack.gifs as gif (gif.id)}
									<button
										type="button"
										class="overflow-hidden rounded-lg border border-border/60 text-left transition hover:opacity-85 disabled:opacity-50"
										onclick={() => void sendGif(gif.id)}
										disabled={sendingAssetId !== null}
										aria-label="GIF «{gif.title}»"
									>
										<video
											src={gif.mediaUrl}
											class="h-24 w-full object-cover"
											autoplay
											loop
											muted
											playsinline
										></video>
										<span class="block truncate px-1.5 py-1 text-[9px] text-muted-foreground"
											>{gif.title}</span
										>
									</button>
								{/each}
							</div>
						{/if}
					</section>
				{/each}
			{/if}
			{#if assetError}<p class="mt-1 px-1 text-[10px] text-destructive" role="alert">
					{assetError}
				</p>{/if}
		</div>
	{/if}
	<div
		class="mt-2 flex items-center gap-1 border-t border-border/50 pt-1.5 {inline ? 'shrink-0' : ''}"
	>
		<button
			type="button"
			class="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition {activeTab ===
			'emoji'
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:bg-muted/60'}"
			onclick={() => selectTab('emoji')}
			aria-pressed={activeTab === 'emoji'}
			data-tab="emoji"><Smile class="h-3.5 w-3.5" /> Эмодзи</button
		>
		<button
			type="button"
			class="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition {activeTab ===
			'stickers'
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:bg-muted/60'}"
			onclick={() => selectTab('stickers')}
			aria-pressed={activeTab === 'stickers'}
			data-tab="stickers"><Sticker class="h-3.5 w-3.5" /> Стикеры</button
		>
		<button
			type="button"
			class="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition {activeTab ===
			'gifs'
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:bg-muted/60'}"
			onclick={() => selectTab('gifs')}
			aria-pressed={activeTab === 'gifs'}
			data-tab="gifs"><Clapperboard class="h-3.5 w-3.5" /> GIF</button
		>
	</div>
</div>
