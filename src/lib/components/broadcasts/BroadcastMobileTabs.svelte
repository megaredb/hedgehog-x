<script lang="ts">
	import {
		Bookmark as BookmarkIcon,
		Coins,
		Image as ImageIcon,
		Info,
		Maximize2,
		MessageCircle,
		Minimize2
	} from '@lucide/svelte';

	type MobileTab = 'overview' | 'illustrations' | 'chat' | 'info' | 'bookmarks' | 'donate';

	interface Props {
		mobileTab: MobileTab;
		isHost: boolean;
		isExpanded: boolean;
		onSelect: (tab: MobileTab) => void;
		onToggleExpanded: () => void;
	}

	let { mobileTab, isHost, isExpanded, onSelect, onToggleExpanded }: Props = $props();

	const tabs = [
		['overview', 'Обзор', ImageIcon],
		['illustrations', 'Иллюстрации', ImageIcon],
		['chat', 'Чат', MessageCircle],
		['info', 'Инфо', Info],
		['donate', 'Донат', Coins]
	] as const;
</script>

<div
	class="absolute inset-x-2 top-2 z-40 hidden items-center gap-0.5 rounded-xl border border-white/15 bg-black/55 p-1 text-white backdrop-blur-md lg:hidden portrait:flex landscape:hidden"
>
	{#each tabs as [key, label, Icon] (key)}
		<button
			type="button"
			class="flex flex-1 items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[8px] font-semibold transition {mobileTab ===
			key
				? 'bg-white/20'
				: 'text-white/70 hover:bg-white/10'}"
			onclick={() => onSelect(key)}
			aria-label={label}><Icon class="h-3 w-3 shrink-0" /> {label}</button
		>
	{/each}
	{#if isHost}
		<button
			type="button"
			class="flex flex-1 items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[8px] font-semibold transition {mobileTab ===
			'bookmarks'
				? 'bg-white/20'
				: 'text-white/70 hover:bg-white/10'}"
			onclick={() => onSelect('bookmarks')}
			aria-label="Закладки"><BookmarkIcon class="h-3 w-3 shrink-0" /> Закладки</button
		>
	{/if}
	<button
		type="button"
		class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15"
		onclick={onToggleExpanded}
		aria-label={isExpanded ? 'Выйти из полноэкранного режима' : 'На весь экран'}
		>{#if isExpanded}<Minimize2 class="h-4 w-4" />{:else}<Maximize2 class="h-4 w-4" />{/if}</button
	>
</div>
