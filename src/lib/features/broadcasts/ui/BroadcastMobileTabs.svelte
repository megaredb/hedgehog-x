<script lang="ts">
	import {
		Bookmark as BookmarkIcon,
		Image as ImageIcon,
		Info,
		ListMusic,
		Maximize2,
		MessageCircle,
		Minimize2
	} from '@lucide/svelte';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { strings } from '$lib/shared/constants';

	type MobileTab = 'overview' | 'illustrations' | 'chat' | 'program' | 'info' | 'bookmarks';

	interface Props {
		mobileTab: MobileTab;
		isHost: boolean;
		isExpanded: boolean;
		mentionUnreadCount?: number;
		/** Community broadcasts show both icons and text on mobile. */
		mobileLabels?: boolean;
		onSelect: (tab: MobileTab) => void;
		onToggleExpanded: () => void;
	}

	let {
		mobileTab,
		isHost,
		isExpanded,
		mentionUnreadCount = 0,
		mobileLabels = false,
		onSelect,
		onToggleExpanded
	}: Props = $props();

	const baseTabs: TabItem<MobileTab>[] = [
		{ value: 'overview', label: strings.broadcasts.tabOverview, icon: ImageIcon },
		{ value: 'illustrations', label: strings.broadcasts.tabIllustrations, icon: ImageIcon },
		{ value: 'chat', label: strings.broadcasts.tabChat, icon: MessageCircle },
		{ value: 'program', label: strings.broadcasts.tabProgram, icon: ListMusic },
		{ value: 'info', label: strings.broadcasts.tabInfo, icon: Info }
	];
	const tabs = $derived<TabItem<MobileTab>[]>(
		(
			(isHost
				? [
						...baseTabs,
						{ value: 'bookmarks', label: strings.broadcasts.tabBookmarks, icon: BookmarkIcon }
					]
				: baseTabs) as TabItem<MobileTab>[]
		).map((item) => (item.value === 'chat' ? { ...item, count: mentionUnreadCount } : item))
	);
</script>

<div
	class="absolute inset-x-2 top-[calc(0.5rem+var(--broadcast-top-offset))] z-40 hidden min-w-0 items-stretch gap-1 overflow-hidden rounded-full border border-white/15 bg-black/55 p-1 text-white backdrop-blur-md lg:hidden portrait:flex landscape:hidden"
>
	<Tabs
		items={tabs}
		value={mobileTab}
		onValueChange={onSelect}
		class="min-w-0 flex-1"
		{mobileLabels}
	/>
	<button
		type="button"
		class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15"
		onclick={onToggleExpanded}
		aria-label={isExpanded
			? strings.broadcasts.exitFullscreenAria
			: strings.broadcasts.enterFullscreenAria}
		>{#if isExpanded}<Minimize2 class="h-4 w-4" aria-hidden="true" />{:else}<Maximize2
				class="h-4 w-4"
				aria-hidden="true"
			/>{/if}</button
	>
</div>
