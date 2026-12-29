<script lang="ts">
	import { Clock, Lock, ZoomIn } from '@lucide/svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { OfflineIllustration } from '$lib/features/offline-db';
	import IllustrationMomentsList from './IllustrationMomentsList.svelte';
	import {
		illustrationSpoilerImageClass,
		illustrationSpoilerTextClass,
		type IllustrationTiming
	} from './illustrations-view';

	interface Props {
		illustration: OfflineIllustration;
		locked: boolean;
		lockLabel: string;
		moments: IllustrationTiming[];
		/** The feature is enabled for this user (original tab-level flag). */
		canSubmitTimecodes: boolean;
		/** `canSubmitTimecodes && chapters.length > 0` — controls the timecode button. */
		canProposeTimecode: boolean;
		onOpen: () => void;
		onProposeTimecode: (event: MouseEvent) => void;
	}

	let {
		illustration,
		locked,
		lockLabel,
		moments,
		canSubmitTimecodes,
		canProposeTimecode,
		onOpen,
		onProposeTimecode
	}: Props = $props();
</script>

<div
	role="button"
	tabindex="0"
	onclick={onOpen}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			onOpen();
		}
	}}
	title={locked ? strings.volume.clickToRevealSpoiler : strings.volume.clickToZoom}
	class="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
>
	<div class="relative aspect-3/4 w-full overflow-hidden bg-muted">
		<BlurhashImage
			src={illustration.imageUrl}
			blurhash={illustration.blurhash}
			alt={illustration.caption || strings.broadcasts.illustrationFallback}
			class="absolute inset-0 transition-all duration-300 {illustrationSpoilerImageClass(locked)}"
			imgClass="transition-transform duration-500 group-hover:scale-105"
			loading="lazy"
		/>
		{#if !locked}
			<div
				class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
			>
				<div
					class="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md"
				>
					<ZoomIn class="h-3.5 w-3.5" />
					<span>{strings.broadcasts.zoomInLabel}</span>
				</div>
			</div>
		{:else}
			<div
				class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/25 p-3 text-center"
			>
				<div
					class="flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-md"
				>
					<Lock class="h-3 w-3" />
					<span>{lockLabel}</span>
				</div>
				<span
					class="rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] text-white/85 opacity-90 transition-opacity group-hover:opacity-100"
				>
					{strings.volume.clickToOpen}
				</span>
			</div>
		{/if}
	</div>
	{#if illustration.caption || moments.length > 0 || canSubmitTimecodes}
		<div class="space-y-1.5 p-3">
			{#if illustration.caption}
				<p
					class="line-clamp-2 text-xs leading-snug font-medium text-foreground {illustrationSpoilerTextClass(
						locked
					)}"
				>
					{illustration.caption}
				</p>
			{/if}
			{#if moments.length > 0}
				<IllustrationMomentsList {moments} {locked} />
			{/if}
			{#if canProposeTimecode}
				<Button
					type="button"
					variant="outline"
					size="sm"
					class="h-7 w-full gap-1 text-[11px]"
					data-guide="moment-submit"
					onclick={onProposeTimecode}
				>
					<Clock class="h-3 w-3" />
					Предложить таймкод
				</Button>
			{/if}
		</div>
	{/if}
</div>
