<script lang="ts">
	import {
		Bookmark as BookmarkIcon,
		Coins,
		Image as ImageIcon,
		Info,
		ListMusic,
		Maximize2,
		MessageCircle,
		Minimize2
	} from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	type MobileTab =
		'overview' | 'illustrations' | 'chat' | 'program' | 'info' | 'bookmarks' | 'donate';

	interface Props {
		mobileTab: MobileTab;
		isHost: boolean;
		isExpanded: boolean;
		onSelect: (tab: MobileTab) => void;
		onToggleExpanded: () => void;
	}

	let { mobileTab, isHost, isExpanded, onSelect, onToggleExpanded }: Props = $props();

	const tabs = [
		['overview', strings.broadcasts.tabOverview, ImageIcon],
		['illustrations', strings.broadcasts.tabIllustrations, ImageIcon],
		['chat', strings.broadcasts.tabChat, MessageCircle],
		['program', strings.broadcasts.tabProgram, ListMusic],
		['info', strings.broadcasts.tabInfo, Info],
		['donate', strings.broadcasts.tabDonate, Coins]
	] as const;
</script>

<div
	class="absolute inset-x-2 top-[calc(0.5rem+var(--broadcast-top-offset))] z-40 hidden min-w-0 items-stretch gap-1 overflow-hidden rounded-xl border border-white/15 bg-black/55 p-1 text-white backdrop-blur-md lg:hidden portrait:flex landscape:hidden"
>
	<div
		class="tabs-scroll flex min-w-0 flex-1 items-stretch gap-0.5 overflow-x-auto overscroll-x-contain"
	>
		{#each tabs as [key, label, Icon] (key)}
			<button
				type="button"
				class="flex min-h-11 min-w-14 shrink-0 grow basis-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-xs leading-tight font-semibold whitespace-nowrap transition {mobileTab ===
				key
					? 'bg-white/20'
					: 'text-white/70 hover:bg-white/10'}"
				onclick={() => onSelect(key)}
				aria-pressed={mobileTab === key}
				><Icon class="h-4 w-4 shrink-0" aria-hidden="true" /><span>{label}</span></button
			>
		{/each}
		{#if isHost}
			<button
				type="button"
				class="flex min-h-11 min-w-14 shrink-0 grow basis-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-xs leading-tight font-semibold whitespace-nowrap transition {mobileTab ===
				'bookmarks'
					? 'bg-white/20'
					: 'text-white/70 hover:bg-white/10'}"
				onclick={() => onSelect('bookmarks')}
				aria-pressed={mobileTab === 'bookmarks'}
				><BookmarkIcon class="h-4 w-4 shrink-0" aria-hidden="true" /><span
					>{strings.broadcasts.tabBookmarks}</span
				></button
			>
		{/if}
	</div>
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

<style>
	.tabs-scroll {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	.tabs-scroll::-webkit-scrollbar {
		display: none;
	}
</style>
