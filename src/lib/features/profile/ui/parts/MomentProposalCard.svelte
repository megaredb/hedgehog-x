<script lang="ts">
	import { Clock, ExternalLink, Image as ImageIcon } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { Badge } from '$lib/shared/ui/badge';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';
	import { formatDuration, formatMoscowDateTime } from '$lib/shared/lib/utils';
	import {
		momentActionLabel,
		proposalStatusClass,
		proposalStatusLabel,
		type MomentProposalCardData
	} from './profile-moments-view';

	interface Props {
		proposal: MomentProposalCardData;
	}

	let { proposal }: Props = $props();
</script>

<article class="rounded-xl border border-border/60 bg-card p-4 shadow-sm">
	<div class="flex flex-col gap-4 sm:flex-row">
		<div class="flex shrink-0 items-start gap-3 sm:block">
			{#if proposal.illustration}
				<div
					class="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-muted sm:h-32 sm:w-24"
					title={proposal.illustration.caption ?? proposal.title}
				>
					<BlurhashImage
						src={proposal.illustration.imageUrl}
						blurhash={proposal.illustration.blurhash}
						alt={proposal.illustration.caption ||
							strings.profileMoments.illustrationAlt(proposal.title)}
						class="h-full w-full"
						loading="lazy"
					/>
				</div>
				{#if proposal.illustration.caption}
					<p class="mt-1 w-20 text-[10px] leading-tight break-words text-muted-foreground sm:w-24">
						{proposal.illustration.caption}
					</p>
				{/if}
			{:else}
				<div
					class="flex h-28 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border/60 bg-muted/30 px-1 text-center text-[10px] text-muted-foreground sm:h-32 sm:w-24"
				>
					<ImageIcon class="size-5" />
					{strings.profileMoments.noIllustration}
				</div>
			{/if}
		</div>

		<div class="min-w-0 flex-1">
			<div class="flex flex-wrap items-start justify-between gap-2">
				<div class="min-w-0">
					<p class="text-sm font-medium break-words">
						{proposal.bookTitle} · {proposal.volumeTitle}
					</p>
					<p class="mt-0.5 text-xs text-muted-foreground">
						{strings.profile.momentChapterLabel(proposal.chapterNumber, proposal.chapterTitle)}
					</p>
				</div>
				<div class="flex flex-wrap items-center gap-1.5">
					<Badge
						variant="outline"
						class="h-6 shrink-0 bg-background/60 px-2 font-medium text-muted-foreground"
					>
						{momentActionLabel(proposal.action)}
					</Badge>
					<Badge
						variant="outline"
						class="h-6 shrink-0 px-2 font-medium {proposalStatusClass(proposal.status)}"
					>
						{proposalStatusLabel(proposal.status)}
					</Badge>
				</div>
			</div>

			<div class="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
				<span
					class="inline-flex items-center gap-1 rounded-md bg-muted/50 px-1.5 py-0.5 font-mono text-xs text-muted-foreground tabular-nums"
				>
					<Clock class="size-3" />
					{formatDuration(proposal.timestampSeconds)}
				</span>
				<p class="text-sm font-medium break-words">{proposal.title}</p>
			</div>
			{#if proposal.note}
				<p class="mt-1.5 text-sm break-words whitespace-pre-line text-muted-foreground">
					{proposal.note}
				</p>
			{/if}
			{#if proposal.reviewComment}
				<div class="mt-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-xs">
					<p class="font-medium text-foreground">
						{strings.profile.momentReviewCommentLabel}
					</p>
					<p class="mt-0.5 break-words whitespace-pre-line text-muted-foreground">
						{proposal.reviewComment}
					</p>
				</div>
			{/if}
			<div
				class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
			>
				<span>
					{strings.profile.momentSubmittedAt(formatMoscowDateTime(proposal.createdAt))}
					{#if proposal.reviewedAt}
						<span class="mx-1">·</span>
						{strings.profile.momentReviewedAt(formatMoscowDateTime(proposal.reviewedAt))}
					{/if}
				</span>
				{#if proposal.href}
					<a
						href={resolve(proposal.href as '/')}
						class="inline-flex items-center gap-1 font-medium text-primary hover:underline"
					>
						{strings.profile.momentOpenLink}
						<ExternalLink class="size-3" />
					</a>
				{/if}
			</div>
		</div>
	</div>
</article>
