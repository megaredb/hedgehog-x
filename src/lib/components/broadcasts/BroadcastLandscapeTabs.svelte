<script lang="ts">
	import {
		Bookmark as BookmarkIcon,
		Coins,
		Image as ImageIcon,
		Info,
		ListMusic,
		Maximize2,
		MessageCircle,
		Minimize2,
		X
	} from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	type LandscapeTab = 'chat' | 'program' | 'illustrations' | 'info' | 'donate' | 'bookmarks';

	interface Props {
		landscapeTab: LandscapeTab;
		isHost: boolean;
		isExpanded: boolean;
		onSelect: (tab: LandscapeTab) => void;
		onToggleExpanded: () => void;
		onCollapseChat: () => void;
	}

	let { landscapeTab, isHost, isExpanded, onSelect, onToggleExpanded, onCollapseChat }: Props =
		$props();

	const tabs = [
		['chat', strings.broadcasts.tabChat, MessageCircle],
		['program', strings.broadcasts.tabProgramShort, ListMusic],
		['info', strings.broadcasts.tabInfo, Info],
		['illustrations', strings.broadcasts.tabIllustrationsShort, ImageIcon],
		['donate', strings.broadcasts.tabDonate, Coins]
	] as const;
</script>

<div
	class="hidden shrink-0 items-center gap-0.5 border-b border-border/40 bg-card/95 p-1 max-lg:landscape:flex"
>
	{#each tabs as [key, label, Icon] (key)}
		<button
			type="button"
			class="flex flex-1 items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[8px] font-semibold transition {landscapeTab ===
			key
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:bg-muted/50'}"
			onclick={() => onSelect(key)}
			aria-pressed={landscapeTab === key}><Icon class="h-3.5 w-3.5" /> {label}</button
		>
	{/each}
	{#if isHost}
		<button
			type="button"
			class="flex flex-1 items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[8px] font-semibold transition {landscapeTab ===
			'bookmarks'
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:bg-muted/50'}"
			onclick={() => onSelect('bookmarks')}
			aria-pressed={landscapeTab === 'bookmarks'}
			><BookmarkIcon class="h-3 w-3" /> {strings.broadcasts.tabBookmarksShort}</button
		>
	{/if}
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
		onclick={onToggleExpanded}
		aria-label={isExpanded
			? strings.broadcasts.exitFullscreenAria
			: strings.broadcasts.enterFullscreenAria}
		>{#if isExpanded}<Minimize2 class="h-3.5 w-3.5" />{:else}<Maximize2
				class="h-3.5 w-3.5"
			/>{/if}</button
	>
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
		onclick={onCollapseChat}
		aria-label={strings.broadcasts.closeChatAria}><X class="h-3.5 w-3.5" /></button
	>
</div>
