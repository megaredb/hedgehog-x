<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import ShareIcon from '../ShareIcon.svelte';

	let {
		copiedLink,
		canNativeShare,
		onClose,
		onShare
	}: {
		copiedLink: boolean;
		canNativeShare: boolean;
		onClose: () => void;
		onShare: () => void;
	} = $props();
</script>

<div class="flex w-full items-center justify-between gap-2">
	<Button variant="ghost" size="sm" onclick={onClose} class="text-xs text-muted-foreground">
		{strings.common.close}
	</Button>

	<div class="flex items-center gap-2">
		<Button variant="default" size="sm" class="gap-1.5 text-xs shadow-sm" onclick={onShare}>
			{#if copiedLink}
				<Check class="h-3.5 w-3.5 text-success-300" />
				<span>{strings.share.copied}</span>
			{:else}
				<ShareIcon class="h-3.5 w-3.5" />
				<span>{canNativeShare ? strings.share.shareAction : strings.share.shareLink}</span>
			{/if}
		</Button>
	</div>
</div>
