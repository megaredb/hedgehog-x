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
		['overview', strings.broadcasts.tabOverview, strings.broadcasts.tabOverview, ImageIcon],
		[
			'illustrations',
			strings.broadcasts.tabIllustrations,
			strings.broadcasts.tabIllustrationsShort,
			ImageIcon
		],
		['chat', strings.broadcasts.tabChat, strings.broadcasts.tabChat, MessageCircle],
		['program', strings.broadcasts.tabProgram, strings.broadcasts.tabProgram, ListMusic],
		['info', strings.broadcasts.tabInfo, strings.broadcasts.tabInfo, Info],
		['donate', strings.broadcasts.tabDonate, strings.broadcasts.tabDonate, Coins]
	] as const;
</script>

<div
	class="absolute inset-x-2 top-[calc(0.5rem+var(--broadcast-top-offset))] z-40 hidden min-w-0 items-center gap-0.5 overflow-hidden rounded-xl border border-white/15 bg-black/55 p-1 text-white backdrop-blur-md lg:hidden portrait:flex landscape:hidden"
>
	{#each tabs as [key, label, shortLabel, Icon] (key)}
		<button
			type="button"
			class="flex min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg px-0.5 py-1 text-[7px] leading-none font-semibold transition {mobileTab ===
			key
				? 'bg-white/20'
				: 'text-white/70 hover:bg-white/10'}"
			onclick={() => onSelect(key)}
			aria-label={label}
			><Icon class="h-3 w-3 shrink-0" /><span class="min-w-0 truncate">{shortLabel}</span></button
		>
	{/each}
	{#if isHost}
		<button
			type="button"
			class="flex min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg px-0.5 py-1 text-[7px] leading-none font-semibold transition {mobileTab ===
			'bookmarks'
				? 'bg-white/20'
				: 'text-white/70 hover:bg-white/10'}"
			onclick={() => onSelect('bookmarks')}
			aria-label={strings.broadcasts.tabBookmarks}
			><BookmarkIcon class="h-3 w-3 shrink-0" /><span class="min-w-0 truncate"
				>{strings.broadcasts.tabBookmarks}</span
			></button
		>
	{/if}
	<button
		type="button"
		class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15"
		onclick={onToggleExpanded}
		aria-label={isExpanded
			? strings.broadcasts.exitFullscreenAria
			: strings.broadcasts.enterFullscreenAria}
		>{#if isExpanded}<Minimize2 class="h-4 w-4" />{:else}<Maximize2 class="h-4 w-4" />{/if}</button
	>
</div>
