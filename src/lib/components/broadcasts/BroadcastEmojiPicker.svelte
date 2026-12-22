<script lang="ts">
	import { Clock, Smile, X } from '@lucide/svelte';
	import { onMount } from 'svelte';

	interface Props {
		onPick: (emoji: string) => void;
		onClose: () => void;
	}

	let { onPick, onClose }: Props = $props();

	const STORAGE_KEY = 'hedgehog:broadcast:recent-emoji';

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
	let recent = $state<string[]>([]);
	let inputEl = $state<HTMLInputElement | null>(null);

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
	const showRecents = $derived(!query.trim() && recent.length > 0 && activeGroup === 'faces');

	onMount(() => {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			const parsed = raw ? JSON.parse(raw) : [];
			if (Array.isArray(parsed))
				recent = parsed.filter((item): item is string => typeof item === 'string').slice(0, 24);
		} catch {
			// Recent emoji are optional.
		}
		void inputEl?.focus();
	});

	function pick(emoji: string) {
		recent = [emoji, ...recent.filter((item) => item !== emoji)].slice(0, 24);
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
		} catch {
			// Persistence is optional.
		}
		onPick(emoji);
	}
</script>

<div
	class="w-72 rounded-xl border border-border/70 bg-popover p-2 text-popover-foreground shadow-2xl"
	role="dialog"
	aria-label="Выбор эмодзи"
>
	<div class="mb-2 flex items-center gap-1.5">
		<Smile class="h-4 w-4 shrink-0 text-muted-foreground" />
		<input
			bind:this={inputEl}
			bind:value={query}
			type="search"
			placeholder="Поиск эмодзи"
			class="h-8 min-w-0 flex-1 rounded-lg bg-muted/70 px-2 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
			aria-label="Поиск эмодзи"
		/>
		<button
			type="button"
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onClose}
			aria-label="Закрыть выбор эмодзи"><X class="h-3.5 w-3.5" /></button
		>
	</div>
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
			<p class="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-muted-foreground">
				<Clock class="h-3 w-3" /> Недавние
			</p>
			<div class="mb-2 grid grid-cols-8 gap-0.5">
				{#each recent as emoji (emoji)}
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
</div>
