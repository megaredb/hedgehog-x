<script lang="ts">
	import { resolve } from '$app/paths';
	import { ListMusic } from '@lucide/svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';
	import GlobalPlayerMomentsPanel from './GlobalPlayerMomentsPanel.svelte';
	import type { GlobalPlayerActions, GlobalPlayerView } from './global-player-view';

	interface Props {
		view: GlobalPlayerView;
		actions: GlobalPlayerActions;
		onNavigate: () => void;
	}

	let { view, actions, onNavigate }: Props = $props();
</script>

<div
	class="flex min-h-0 flex-1 flex-col justify-center py-2 max-lg:landscape:h-full max-lg:landscape:py-1"
>
	{#if view.isMomentsPanelOpen && view.hasMomentPanelContent}
		<div
			class="flex min-h-0 flex-1 flex-col rounded-2xl border border-border/60 bg-muted/30 p-3 backdrop-blur-sm"
			role="region"
			aria-label={view.momentsPanelTitle}
		>
			<GlobalPlayerMomentsPanel
				title={view.momentsPanelTitle}
				moments={view.moments}
				currentMoment={view.currentChapterMoment}
				isBroadcast={view.isBroadcast}
				showSpoilers={view.showSpoilerMoments}
				canSeek={view.canSeekMoments}
				listClass="min-h-0 flex-1"
				isMomentLocked={view.isMomentLocked}
				momentDisplaySeconds={view.momentDisplaySeconds}
				onSeek={actions.seekMoment}
				onToggleSpoilers={actions.toggleSpoilers}
				onClose={() => actions.setMomentsPanelOpen(false)}
			/>
		</div>
	{:else}
		<div class="flex flex-col items-center justify-center gap-4 max-lg:landscape:gap-2">
			{#if view.activeArtwork}
				{#if view.volumeHref}
					<a
						href={resolve(view.volumeHref as '/')}
						onclick={onNavigate}
						class="block aspect-square w-full max-w-[min(78vw,20rem,calc(var(--app-height,100dvh)*0.38))] max-lg:landscape:max-w-[min(100%,11rem,calc(var(--app-height,100dvh)*0.48))]"
					>
						<BlurhashImage
							class="h-full w-full rounded-2xl border border-border/40 object-cover shadow-2xl"
							src={view.activeArtwork}
							alt={view.track?.title ?? strings.volume.illustrationsTab}
							blurhash={view.track?.blurhash}
							loading="eager"
						/>
					</a>
				{:else}
					<BlurhashImage
						class="aspect-square w-full max-w-[min(78vw,20rem,calc(var(--app-height,100dvh)*0.38))] rounded-2xl border border-border/40 object-cover shadow-2xl max-lg:landscape:max-w-[min(100%,11rem,calc(var(--app-height,100dvh)*0.48))]"
						src={view.activeArtwork}
						alt={view.track?.title ?? strings.volume.illustrationsTab}
						blurhash={view.track?.blurhash}
						loading="eager"
					/>
				{/if}
			{/if}

			<div class="w-full space-y-1 text-left max-lg:landscape:text-center">
				<p
					class="line-clamp-2 text-lg leading-snug font-bold tracking-tight sm:text-xl max-lg:landscape:line-clamp-1 max-lg:landscape:text-base"
				>
					{view.track?.title ?? strings.player.chapterFallback}
				</p>
				<p class="truncate text-sm text-muted-foreground max-lg:landscape:text-xs">
					{#if view.volumeHref}
						<a href={resolve(view.volumeHref as '/')} onclick={onNavigate} class="hover:underline">
							{view.track?.album ?? strings.player.volumeFallback}
						</a>
					{:else}
						{view.track?.album ?? strings.player.volumeFallback}
					{/if}
				</p>
				<!-- Fixed-height slot prevents the centered stage from jumping when moments load. -->
				<div class="min-h-[38px] pt-1.5 max-lg:landscape:flex max-lg:landscape:justify-center">
					{#if view.hasMomentPanelContent}
						{@const activeMomentUnlocked =
							view.currentChapterMoment && !view.isMomentLocked(view.currentChapterMoment)
								? view.currentChapterMoment
								: null}
						<button
							type="button"
							class="inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border/60 bg-muted/50 px-3 text-xs font-medium text-foreground transition hover:bg-muted"
							onclick={() => {
								actions.setMomentsPanelOpen(true);
								actions.setSpeedMenuOpen(false);
							}}
						>
							<ListMusic class="h-3.5 w-3.5 shrink-0 text-primary" />
							<span class="truncate">
								{activeMomentUnlocked
									? activeMomentUnlocked.title
									: `${view.momentsPanelTitle} (${view.moments.length})`}
							</span>
						</button>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>
