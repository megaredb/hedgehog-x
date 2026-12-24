<script lang="ts">
	import { Clock, MessageCircle } from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { CHAT_SLOW_MODE_OPTIONS, type ChatSlowModeSeconds } from '$lib/entities/chat';
	import { strings } from '$lib/shared/constants';

	interface Props {
		chatEnabled: boolean;
		slowModeSeconds: number;
		onSetChat: (enabled: boolean) => void;
		onSetSlowMode?: (seconds: ChatSlowModeSeconds) => void;
	}

	let { chatEnabled, slowModeSeconds, onSetChat, onSetSlowMode }: Props = $props();
</script>

<label
	class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/20 px-3 py-2 text-xs"
>
	<span class="flex items-center gap-1.5"
		><MessageCircle class="h-3.5 w-3.5 text-muted-foreground" />{strings.broadcasts
			.broadcastChatAria}</span
	>
	<Switch
		checked={chatEnabled}
		onCheckedChange={onSetChat}
		aria-label={strings.broadcasts.broadcastChatAria}
	/>
</label>
{#if onSetSlowMode}
	<div class="mt-2 rounded-xl border border-border/50 bg-muted/20 p-3">
		<div class="flex items-center justify-between gap-2 text-xs">
			<span class="flex items-center gap-1.5 font-medium"
				><Clock class="h-3.5 w-3.5 text-muted-foreground" />{strings.broadcasts.slowModeLabel}</span
			>
		</div>
		<div class="mt-2 flex flex-wrap gap-1">
			{#each CHAT_SLOW_MODE_OPTIONS as seconds (seconds)}
				<button
					type="button"
					class="rounded-md px-2 py-1 text-[11px] font-medium transition {slowModeSeconds ===
					seconds
						? 'bg-primary text-primary-foreground'
						: 'bg-background/70 text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => onSetSlowMode(seconds)}
				>
					{seconds === 0 ? strings.broadcasts.offLabel : `${seconds} с`}
				</button>
			{/each}
		</div>
	</div>
{/if}
