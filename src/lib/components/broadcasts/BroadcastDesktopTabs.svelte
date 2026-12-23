<script lang="ts">
	import { Maximize2, Minimize2, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { TabBar, type TabBarItem } from '$lib/components/ui/tabs';
	import { strings } from '$lib/constants/strings';

	type DesktopTab = 'chat' | 'program' | 'info' | 'bookmarks';

	interface Props {
		desktopTab: DesktopTab;
		isHost: boolean;
		canManage?: boolean;
		kind: string;
		isExpanded: boolean;
		onSelect: (tab: DesktopTab) => void;
		onEndBroadcast: () => void;
		onToggleExpanded: () => void;
		onCollapseChat: () => void;
	}

	let {
		desktopTab,
		isHost,
		canManage = false,
		kind,
		isExpanded,
		onSelect,
		onEndBroadcast,
		onToggleExpanded,
		onCollapseChat
	}: Props = $props();

	const baseTabs: TabBarItem<DesktopTab>[] = [
		{ value: 'chat', label: strings.broadcasts.tabChat },
		{ value: 'program', label: strings.broadcasts.tabProgram },
		{ value: 'info', label: strings.broadcasts.tabInfo }
	];
	const tabs = $derived<TabBarItem<DesktopTab>[]>(
		isHost
			? [...baseTabs, { value: 'bookmarks', label: strings.broadcasts.tabBookmarks }]
			: baseTabs
	);
</script>

<header
	class="hidden shrink-0 items-center justify-between gap-1 border-b border-border/40 px-2 py-2 lg:flex"
>
	<TabBar items={tabs} value={desktopTab} {onSelect} variant="desktop" />
	<div class="flex shrink-0 items-center gap-0.5">
		{#if canManage && kind === 'live'}
			<Button size="sm" variant="destructive" class="h-7 px-2 text-[11px]" onclick={onEndBroadcast}
				>{strings.broadcasts.endBroadcastShort}</Button
			>
		{/if}
		<button
			type="button"
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onToggleExpanded}
			title={isExpanded
				? strings.broadcasts.exitFullscreenAria
				: strings.broadcasts.enterFullscreenAria}
			aria-label={isExpanded
				? strings.broadcasts.exitFullscreenAria
				: strings.broadcasts.enterFullscreenAria}
		>
			{#if isExpanded}<Minimize2 class="h-3.5 w-3.5" />{:else}<Maximize2 class="h-3.5 w-3.5" />{/if}
		</button>
		<button
			type="button"
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onCollapseChat}
			title={strings.broadcasts.closeChatAria}
			aria-label={strings.broadcasts.closeChatAria}
		>
			<X class="h-3.5 w-3.5" />
		</button>
	</div>
</header>
