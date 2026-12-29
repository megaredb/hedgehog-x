<script lang="ts">
	import type { BroadcastChatRowMessage } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';

	interface Props {
		message: BroadcastChatRowMessage;
		canModerateChat: boolean;
		isAuthorMuted: boolean;
		sentTimeLabel: string;
		sentTimeFullLabel: string;
		recordedTimeTitle?: string;
	}

	let {
		message,
		canModerateChat,
		isAuthorMuted,
		sentTimeLabel,
		sentTimeFullLabel,
		recordedTimeTitle
	}: Props = $props();
</script>

<div class="flex min-h-6 w-full min-w-0 flex-nowrap items-center">
	<div class="flex min-w-0 items-center gap-1.5">
		<span class="truncate text-[11px] font-semibold">{message.name}</span>
		{#if message.role === 'admin'}
			<span
				class="shrink-0 rounded-full border border-violet-500/20 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700 dark:text-violet-300"
				>{strings.broadcasts.adminBadge}</span
			>
		{:else if message.role === 'author'}
			<span
				class="shrink-0 rounded-full border border-info-500/20 bg-info-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-info-700 dark:text-info-300"
				>{strings.broadcasts.authorBadge}</span
			>
		{/if}
		{#if canModerateChat && isAuthorMuted}
			<span
				class="shrink-0 rounded-full border border-warning-500/25 bg-warning-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-warning-700 dark:text-warning-300"
				>{strings.broadcasts.mutedBadge}</span
			>
		{/if}
	</div>
	<span
		class="ml-auto shrink-0 pl-1.5 font-mono text-[9px] text-muted-foreground"
		title={recordedTimeTitle ?? sentTimeFullLabel}
		data-slot="broadcast-message-time"
	>
		{sentTimeLabel}{#if message.editedAt}<span class="ml-1">изменено</span>{/if}
	</span>
</div>
