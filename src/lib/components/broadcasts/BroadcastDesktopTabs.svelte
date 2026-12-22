<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { strings } from '$lib/constants/strings';

	type DesktopTab = 'chat' | 'program' | 'info' | 'bookmarks';

	interface Props {
		desktopTab: DesktopTab;
		isHost: boolean;
		canManage?: boolean;
		kind: string;
		chatEnabled: boolean;
		onSelect: (tab: DesktopTab) => void;
		onSetChat: (enabled: boolean) => void;
		onEndBroadcast: () => void;
	}

	let {
		desktopTab,
		isHost,
		canManage = false,
		kind,
		chatEnabled,
		onSelect,
		onSetChat,
		onEndBroadcast
	}: Props = $props();

	const tabs = [
		['chat', strings.broadcasts.tabChat],
		['program', strings.broadcasts.tabProgram],
		['info', strings.broadcasts.tabInfo]
	] as const;
</script>

<header
	class="hidden shrink-0 items-center justify-between gap-2 border-b border-border/40 p-3 lg:flex"
>
	<div class="flex items-center gap-1">
		{#each tabs as [key, label] (key)}
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-medium transition {desktopTab === key
					? 'bg-muted text-foreground'
					: 'text-muted-foreground hover:bg-muted/60'}"
				onclick={() => onSelect(key)}
			>
				{label}
			</button>
		{/each}
		{#if isHost}
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-medium transition {desktopTab === 'bookmarks'
					? 'bg-muted text-foreground'
					: 'text-muted-foreground hover:bg-muted/60'}"
				onclick={() => onSelect('bookmarks')}
			>
				{strings.broadcasts.tabBookmarks}
			</button>
		{/if}
	</div>
	<div class="flex items-center gap-2">
		{#if canManage && kind !== 'published' && desktopTab === 'chat'}
			<label class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
				{strings.broadcasts.tabChat}
				<Switch
					checked={chatEnabled}
					onCheckedChange={onSetChat}
					aria-label={strings.broadcasts.broadcastChatAria}
				/>
			</label>
		{/if}
		{#if canManage && kind === 'live'}
			<Button size="sm" variant="destructive" onclick={onEndBroadcast}
				>{strings.broadcasts.endBroadcastShort}</Button
			>
		{/if}
	</div>
</header>
