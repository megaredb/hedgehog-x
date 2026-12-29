<script lang="ts">
	import * as Drawer from '$lib/shared/ui/drawer/index.js';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import GlobalPlayerTrackSummary from './GlobalPlayerTrackSummary.svelte';
	import GlobalPlayerDrawerHeader from './GlobalPlayerDrawerHeader.svelte';
	import GlobalPlayerDrawerStage from './GlobalPlayerDrawerStage.svelte';
	import GlobalPlayerDrawerDeck from './GlobalPlayerDrawerDeck.svelte';
	import type { GlobalPlayerActions, GlobalPlayerView } from './global-player-view';

	interface Props {
		view: GlobalPlayerView;
		actions: GlobalPlayerActions;
		open?: boolean;
		onOpenChange?: (next: boolean) => void;
	}

	let { view, actions, open = $bindable(false), onOpenChange }: Props = $props();
</script>

<div class="player-mobile block pb-[env(safe-area-inset-bottom)] md:hidden">
	<Drawer.Root bind:open shouldScaleBackground={false} {onOpenChange}>
		<div class="flex w-full items-center gap-3 px-3 py-2 transition-colors">
			<Drawer.Trigger class="min-w-0 flex-1">
				{#snippet child({ props })}
					<!-- Mini-bar trigger: cover + title open the drawer; Play stays a sibling. -->
					<button
						{...props}
						type="button"
						class={cn(
							'flex min-w-0 flex-1 items-center gap-3 rounded-md text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:bg-muted/50',
							props?.class || ''
						)}
					>
						<span class="sr-only">{strings.player.openPlayerAria}</span>
						<GlobalPlayerTrackSummary
							variant="mini"
							track={view.track}
							volumeHref={view.volumeHref}
							playbackSource={view.playbackSource}
							showSourceBadge={view.showSourceBadge}
						/>
					</button>
				{/snippet}
			</Drawer.Trigger>

			<!-- Only Play button in the mini-bar to prevent overflow -->
			<div class="shrink-0">
				<AudioPlayer.Play />
			</div>
		</div>

		<Drawer.Content
			hideHandle
			class="z-120 overflow-hidden bg-background data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-[var(--app-height,100dvh)] data-[vaul-drawer-direction=bottom]:max-h-[var(--app-height,100dvh)] data-[vaul-drawer-direction=bottom]:rounded-t-[1.25rem] data-[vaul-drawer-direction=bottom]:border-t"
		>
			{#if view.activeArtwork}
				<div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
					<img
						src={view.activeArtwork}
						alt=""
						class="h-full w-full scale-125 object-cover opacity-[0.14] blur-3xl select-none dark:opacity-[0.22]"
					/>
					<div
						class="absolute inset-0 bg-linear-to-b from-background/55 via-background/85 to-background"
					></div>
				</div>
			{/if}

			<Drawer.DrawerBase
				height="full"
				showHandle={false}
				showCloseButton={false}
				swipeDismissible={false}
				closeOnEscape={false}
				autofocus={false}
				dialogRole={false}
				class="relative z-10 mx-auto flex h-full w-full max-w-120 flex-col bg-transparent px-5 sm:px-8 max-lg:landscape:max-w-4xl max-lg:landscape:px-6"
				style="padding-top: max(env(safe-area-inset-top), 0.5rem); padding-bottom: max(env(safe-area-inset-bottom), 1rem);"
				bodyClass="mx-[-0.5rem] my-[-0.25rem] flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-0 py-0"
				contentClass="flex min-h-0 flex-1 flex-col"
			>
				{#snippet header()}
					<!-- Top grab indicator -->
					<div
						class="mx-auto mb-1.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/25 max-lg:landscape:hidden"
						aria-hidden="true"
					></div>

					<GlobalPlayerDrawerHeader
						{view}
						{actions}
						onClose={() => (open = false)}
						onNavigate={() => (open = false)}
					/>
				{/snippet}

				<!-- Main body: vertical flex in portrait, 2-column grid in landscape -->
				<div
					class="flex min-h-0 flex-1 flex-col max-lg:landscape:grid max-lg:landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] max-lg:landscape:items-center max-lg:landscape:gap-6"
				>
					<GlobalPlayerDrawerStage {view} {actions} onNavigate={() => (open = false)} />
					<GlobalPlayerDrawerDeck {view} {actions} />
				</div>
			</Drawer.DrawerBase>
		</Drawer.Content>
	</Drawer.Root>
</div>
