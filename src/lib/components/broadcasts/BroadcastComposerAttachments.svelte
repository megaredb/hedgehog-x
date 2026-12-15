<script lang="ts">
	import { Link as LinkIcon, Reply, X } from '@lucide/svelte';
	import { linkLabel } from '$lib/broadcasts/chat-view';
	import { strings } from '$lib/constants/strings';

	interface PendingIllustration {
		id: string;
		imageUrl: string;
		caption: string | null;
		showAtSeconds: number;
	}

	interface Props {
		replyTo: { name: string; body: string } | null;
		onClearReply: () => void;
		pendingLink: string | null;
		pendingPreview: { image?: string | null } | null;
		onRemoveLink: () => void;
		pendingIllustrations: PendingIllustration[];
		timingIllustrations: boolean;
		pageTimelineTime: number;
		onRemoveIllustration: (id: string) => void;
	}

	let {
		replyTo,
		onClearReply,
		pendingLink,
		pendingPreview,
		onRemoveLink,
		pendingIllustrations,
		timingIllustrations,
		pageTimelineTime,
		onRemoveIllustration
	}: Props = $props();
</script>

{#if replyTo}
	<div class="mb-2 flex items-center gap-2 rounded-xl border border-primary/25 bg-muted/40 p-2">
		<Reply class="h-4 w-4 shrink-0 text-primary" />
		<div class="min-w-0 flex-1">
			<p class="text-[10px] font-semibold text-primary">
				{strings.broadcasts.replyToName(replyTo.name)}
			</p>
			<p class="truncate text-[9px] text-muted-foreground">{replyTo.body}</p>
		</div>
		<button
			type="button"
			class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onClearReply}
			aria-label={strings.broadcasts.cancelReplyAria}><X class="h-3.5 w-3.5" /></button
		>
	</div>
{/if}

{#if pendingLink}
	{@const preview = linkLabel(pendingLink)}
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
		<button
			type="button"
			class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onRemoveLink}
			aria-label={strings.broadcasts.removeLinkAria}><X class="h-3.5 w-3.5" /></button
		>
	</div>
{/if}

{#if pendingIllustrations.length > 0}
	<div class="mb-2 flex gap-2 overflow-x-auto">
		{#each pendingIllustrations as image (image.id)}
			<div class="relative shrink-0">
				<img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="h-14 w-20 rounded-lg object-cover {timingIllustrations &&
					image.showAtSeconds > pageTimelineTime
						? 'blur-md'
						: ''}"
					loading="lazy"
				/>
				<button
					type="button"
					class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-background text-foreground shadow"
					onclick={() => onRemoveIllustration(image.id)}
					aria-label={strings.broadcasts.removeIllustrationAria}><X class="h-2.5 w-2.5" /></button
				>
			</div>
		{/each}
	</div>
{/if}
