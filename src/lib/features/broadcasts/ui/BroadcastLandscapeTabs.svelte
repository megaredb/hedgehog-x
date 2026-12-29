<script lang="ts">
	import {
		Bookmark as BookmarkIcon,
		Image as ImageIcon,
		Info,
		ListMusic,
		Maximize2,
		MessageCircle,
		Minimize2,
		X
	} from '@lucide/svelte';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { strings } from '$lib/shared/constants';

	type LandscapeTab = 'chat' | 'program' | 'illustrations' | 'info' | 'bookmarks';

	interface Props {
		landscapeTab: LandscapeTab;
		isHost: boolean;
		isExpanded: boolean;
		mentionUnreadCount?: number;
		onSelect: (tab: LandscapeTab) => void;
		onToggleExpanded: () => void;
		onCollapseChat: () => void;
	}

	let {
		landscapeTab,
		isHost,
		isExpanded,
		mentionUnreadCount = 0,
		onSelect,
		onToggleExpanded,
		onCollapseChat
	}: Props = $props();

	const baseTabs: TabItem<LandscapeTab>[] = [
		{ value: 'chat', label: strings.broadcasts.tabChat, icon: MessageCircle },
		{ value: 'program', label: strings.broadcasts.tabProgram, icon: ListMusic },
		{ value: 'info', label: strings.broadcasts.tabInfo, icon: Info },
		{ value: 'illustrations', label: strings.broadcasts.tabIllustrations, icon: ImageIcon }
	];
	const tabs = $derived<TabItem<LandscapeTab>[]>(
		(
			(isHost
				? [
						...baseTabs,
						{
							value: 'bookmarks',
							label: strings.broadcasts.tabBookmarks,
							icon: BookmarkIcon
						}
					]
				: baseTabs) as TabItem<LandscapeTab>[]
		).map((item) => (item.value === 'chat' ? { ...item, count: mentionUnreadCount } : item))
	);
</script>

<div
	class="hidden shrink-0 items-center gap-0.5 border-b border-border/40 bg-card/95 p-1 max-lg:landscape:flex"
>
	<Tabs items={tabs} value={landscapeTab} onValueChange={onSelect} class="min-w-0 flex-1" />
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
