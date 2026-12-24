<script lang="ts">
	import type { BroadcastIllustration, BroadcastProgramMoment } from '$lib/entities/broadcast';
	import ComposerIllustrationPreview from './chat-parts/ComposerIllustrationPreview.svelte';
	import ComposerLinkPreview from './chat-parts/ComposerLinkPreview.svelte';
	import ComposerMomentPreview from './chat-parts/ComposerMomentPreview.svelte';
	import ComposerReplyPreview from './chat-parts/ComposerReplyPreview.svelte';

	interface Props {
		replyTo: { name: string; body: string } | null;
		onClearReply: () => void;
		pendingLink: string | null;
		pendingPreview: { image?: string | null } | null;
		onRemoveLink: () => void;
		pendingIllustrations: BroadcastIllustration[];
		pendingMoments: BroadcastProgramMoment[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		onRemoveIllustration: (id: string) => void;
		onRemoveMoment: (key: string) => void;
	}

	let {
		replyTo,
		onClearReply,
		pendingLink,
		pendingPreview,
		onRemoveLink,
		pendingIllustrations,
		pendingMoments,
		timingIllustrations,
		isRevealed,
		onRemoveIllustration,
		onRemoveMoment
	}: Props = $props();
</script>

{#if replyTo}
	<ComposerReplyPreview {replyTo} onClear={onClearReply} />
{/if}
{#if pendingLink}
	<ComposerLinkPreview {pendingLink} {pendingPreview} onRemove={onRemoveLink} />
{/if}
<ComposerIllustrationPreview
	{pendingIllustrations}
	{timingIllustrations}
	{isRevealed}
	onRemove={onRemoveIllustration}
/>
<ComposerMomentPreview {pendingMoments} onRemove={onRemoveMoment} />
