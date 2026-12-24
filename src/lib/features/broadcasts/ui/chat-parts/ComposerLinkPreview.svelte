<script lang="ts">
	import { Link as LinkIcon } from '@lucide/svelte';
	import { linkLabel } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import AttachmentDismissButton from './AttachmentDismissButton.svelte';

	interface Props {
		pendingLink: string;
		pendingPreview: { image?: string | null } | null;
		onRemove: () => void;
	}

	let { pendingLink, pendingPreview, onRemove }: Props = $props();
	const preview = $derived(linkLabel(pendingLink));
</script>

<div class="mb-2 flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 p-2">
	{#if pendingPreview?.image}
		<img
			src={pendingPreview.image}
			alt=""
			class="h-10 w-10 shrink-0 rounded-lg object-cover"
			loading="lazy"
		/>
	{:else}
		<span
			class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
			><LinkIcon class="h-4 w-4" /></span
		>
	{/if}
	<div class="min-w-0 flex-1">
		<p class="text-[10px] font-semibold">{preview.host}</p>
		<p class="truncate text-[9px] text-muted-foreground">{pendingLink}</p>
	</div>
	<AttachmentDismissButton label={strings.broadcasts.removeLinkAria} onclick={onRemove} />
</div>
