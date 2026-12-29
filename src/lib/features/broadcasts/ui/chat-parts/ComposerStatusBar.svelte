<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		canManage: boolean;
		slowModeWaitSeconds: number;
		slowModeSeconds: number;
		chatTextLength: number;
		maxLength: number;
		chatError: string | null;
		showLinkHint: boolean;
	}

	let {
		canManage,
		slowModeWaitSeconds,
		slowModeSeconds,
		chatTextLength,
		maxLength,
		chatError,
		showLinkHint
	}: Props = $props();
</script>

<div class="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
	<span>
		{#if !canManage && slowModeWaitSeconds > 0}
			{strings.broadcasts.slowModeWaitLabel(slowModeWaitSeconds)}
		{:else if !canManage && slowModeSeconds > 0}
			{strings.broadcasts.slowModeCounter(slowModeSeconds, chatTextLength, maxLength)}
		{:else}
			{strings.broadcasts.charCounter(chatTextLength, maxLength)}
		{/if}
	</span>
	{#if chatError}<span class="text-destructive" role="alert">{chatError}</span>{/if}
</div>
{#if showLinkHint}<p class="mt-1 text-[10px] text-destructive" role="alert">
		{strings.broadcasts.allowedLinksHint}
	</p>{/if}
