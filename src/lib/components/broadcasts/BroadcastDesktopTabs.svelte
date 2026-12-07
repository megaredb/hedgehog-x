<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';

	type DesktopTab = 'chat' | 'info' | 'bookmarks';

	interface Props {
		desktopTab: DesktopTab;
		isHost: boolean;
		kind: string;
		chatEnabled: boolean;
		onSelect: (tab: DesktopTab) => void;
		onSetChat: (enabled: boolean) => void;
		onEndBroadcast: () => void;
	}

	let { desktopTab, isHost, kind, chatEnabled, onSelect, onSetChat, onEndBroadcast }: Props =
		$props();

	const tabs = [
		['chat', 'Чат'],
		['info', 'Инфо']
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
				Закладки
			</button>
		{/if}
	</div>
	<div class="flex items-center gap-2">
		{#if isHost && kind !== 'published' && desktopTab === 'chat'}
			<label class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
				Чат
				<Switch checked={chatEnabled} onCheckedChange={onSetChat} aria-label="Чат трансляции" />
			</label>
		{/if}
		{#if isHost && kind === 'live'}
			<Button size="sm" variant="destructive" onclick={onEndBroadcast}>Завершить</Button>
		{/if}
	</div>
</header>
