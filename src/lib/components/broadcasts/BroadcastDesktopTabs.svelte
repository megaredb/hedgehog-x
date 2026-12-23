<script lang="ts">
	import { Maximize2, Minimize2, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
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

	const tabs = [
		['chat', strings.broadcasts.tabChat],
		['program', strings.broadcasts.tabProgram],
		['info', strings.broadcasts.tabInfo]
	] as const;
</script>

<header
	class="hidden shrink-0 items-center justify-between gap-1 border-b border-border/40 px-2 py-2 lg:flex"
>
	<div class="flex min-w-0 items-center gap-0.5">
		{#each tabs as [key, label] (key)}
			<button
				type="button"
				class="rounded-lg px-2 py-1.5 text-[11px] font-medium transition {desktopTab === key
					? 'bg-muted text-foreground'
					: 'text-muted-foreground hover:bg-muted/60'}"
				onclick={() => onSelect(key)}
				aria-pressed={desktopTab === key}
			>
				{label}
			</button>
		{/each}
		{#if isHost}
			<button
				type="button"
				class="rounded-lg px-2 py-1.5 text-[11px] font-medium transition {desktopTab === 'bookmarks'
					? 'bg-muted text-foreground'
					: 'text-muted-foreground hover:bg-muted/60'}"
				onclick={() => onSelect('bookmarks')}
				aria-pressed={desktopTab === 'bookmarks'}
			>
				{strings.broadcasts.tabBookmarks}
			</button>
		{/if}
	</div>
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
