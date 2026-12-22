<script lang="ts">
	import { ChevronLeft, Clapperboard, Clock, Smile, Sticker, X } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import type { BroadcastGif, BroadcastStickerPack } from '$lib/broadcasts/chat-assets';
	import BroadcastStickerMedia from './BroadcastStickerMedia.svelte';

	interface Props {
		onPick: (emoji: string) => void;
		onClose: () => void;
		recentEmojis?: string[];
		stickerPacks?: BroadcastStickerPack[];
		gifs?: BroadcastGif[];
		onSendSticker?: (id: string) => void | Promise<boolean | void>;
		onSendGif?: (id: string) => void | Promise<boolean | void>;
	}

	let {
		onPick,
		onClose,
		recentEmojis = [],
		stickerPacks = [],
		gifs = [],
		onSendSticker,
		onSendGif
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
	let sendingAssetId = $state<string | null>(null);
	let assetError = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);
	const activeStickerPack = $derived(
		stickerPacks.find((pack) => pack.id === activeStickerPackId) ?? null
	);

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
	const visible = $derived(
		query.trim()
			? visibleBySearch
			: (groups.find((group) => group.id === activeGroup)?.entries ?? [])
	);
	const showRecents = $derived(!query.trim() && recentEmojis.length > 0);

	onMount(() => {
		void inputEl?.focus();
	});

	function pick(emoji: string) {
		onPick(emoji);
	}

	function selectTab(tab: 'emoji' | 'stickers' | 'gifs') {
		activeTab = tab;
		query = '';
		assetError = '';
		if (tab !== 'stickers') activeStickerPackId = null;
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
	class="w-80 rounded-xl border border-border/70 bg-popover p-2 text-popover-foreground shadow-2xl"
	role="dialog"
	aria-label={activeTab === 'emoji'
		? 'Выбор эмодзи'
		: activeTab === 'stickers'
			? 'Выбор стикера'
			: 'Выбор GIF'}
>
	<div class="mb-2 flex items-center gap-1.5">
		{#if activeTab === 'emoji'}
			<Smile class="h-4 w-4 shrink-0 text-muted-foreground" />
			<input
				bind:this={inputEl}
				bind:value={query}
				type="search"
				placeholder="Поиск эмодзи"
				class="h-8 min-w-0 flex-1 rounded-lg bg-muted/70 px-2 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
				aria-label="Поиск эмодзи"
			/>
		{:else}
			<span class="flex h-8 min-w-0 flex-1 items-center gap-1.5 text-xs font-semibold">
				{#if activeTab === 'stickers'}<Sticker class="h-4 w-4" /> Стикеры{:else}
					<Clapperboard class="h-4 w-4" /> GIF{/if}
			</span>
		{/if}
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
						onclick={() => (activeGroup = group.id)}
						aria-label={group.label}
						aria-pressed={activeGroup === group.id}>{group.icon}</button
					>
				{/each}
			</div>
		{/if}
		<div class="max-h-64 overflow-y-auto overscroll-contain pr-0.5">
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
			{#if query.trim() && visible.length === 0}
				<p class="py-6 text-center text-xs text-muted-foreground">Ничего не найдено</p>
			{:else if !query.trim()}
				<p class="mb-1 px-1 text-[10px] font-semibold text-muted-foreground">
					{groups.find((group) => group.id === activeGroup)?.label}
				</p>
			{/if}
			<div class="grid grid-cols-8 gap-0.5">
				{#each visible as entry (entry.emoji)}
					<button
						type="button"
						class="flex h-8 items-center justify-center rounded-md text-lg transition hover:bg-muted"
						onclick={() => pick(entry.emoji)}
						aria-label={entry.emoji}>{entry.emoji}</button
					>
				{/each}
			</div>
		</div>
	{:else if activeTab === 'stickers'}
		<div class="max-h-64 overflow-y-auto overscroll-contain pr-0.5">
			{#if activeStickerPack}
				<div class="mb-1.5 flex items-center gap-1.5 px-1">
					<button
						type="button"
						class="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
						onclick={() => (activeStickerPackId = null)}
						aria-label="К списку наборов стикеров"><ChevronLeft class="h-3.5 w-3.5" /></button
					>
					<span class="truncate text-[11px] font-semibold">{activeStickerPack.title}</span>
				</div>
				{#if activeStickerPack.stickers.length === 0}
					<p class="py-6 text-center text-xs text-muted-foreground">В наборе пока нет стикеров</p>
				{:else}
					<div class="grid grid-cols-4 gap-1">
						{#each activeStickerPack.stickers as sticker (sticker.id)}
							<button
								type="button"
								class="flex h-16 items-center justify-center rounded-lg transition hover:bg-muted disabled:opacity-50"
								onclick={() => void sendSticker(sticker.id)}
								disabled={sendingAssetId !== null}
								aria-label="Стикер «{activeStickerPack.title}»"
								><BroadcastStickerMedia
									mediaUrl={sticker.mediaUrl}
									mediaType={sticker.mediaType}
									alt={activeStickerPack.title}
									class="h-16 w-16 object-contain"
								/>
							</button>
						{/each}
					</div>
				{/if}
				{#if assetError}<p class="mt-1 px-1 text-[10px] text-destructive" role="alert">
						{assetError}
					</p>{/if}
			{:else if stickerPacks.length === 0}
				<p class="py-6 text-center text-xs text-muted-foreground">Стикеры пока не настроены</p>
			{:else}
				<p class="mb-1.5 px-1 text-[10px] font-semibold text-muted-foreground">Наборы стикеров</p>
				<div class="grid grid-cols-2 gap-2">
					{#each stickerPacks as pack (pack.id)}
						<button
							type="button"
							class="rounded-xl border border-border/60 bg-muted/30 p-2 text-left transition hover:bg-muted/70"
							onclick={() => (activeStickerPackId = pack.id)}
							aria-label="Открыть набор «{pack.title}»"
						>
							<div class="flex h-20 items-center justify-center">
								{#if pack.stickers[0]}
									<BroadcastStickerMedia
										mediaUrl={pack.stickers[0].mediaUrl}
										mediaType={pack.stickers[0].mediaType}
										alt={pack.title}
										class="h-16 w-16 object-contain"
									/>
								{:else}<Sticker class="h-8 w-8 text-muted-foreground" />{/if}
							</div>
							<p class="mt-1 truncate text-[11px] font-semibold">{pack.title}</p>
							<p class="text-[9px] text-muted-foreground">{pack.stickers.length} шт.</p>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{:else}
		<div class="max-h-64 overflow-y-auto overscroll-contain pr-0.5">
			{#if gifs.length === 0}
				<p class="py-6 text-center text-xs text-muted-foreground">GIF пока не настроены</p>
			{:else}
				<div class="grid grid-cols-2 gap-1.5">
					{#each gifs as gif (gif.id)}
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
			{#if assetError}<p class="mt-1 px-1 text-[10px] text-destructive" role="alert">
					{assetError}
				</p>{/if}
		</div>
	{/if}
	<div class="mt-2 flex items-center gap-1 border-t border-border/50 pt-1.5">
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
