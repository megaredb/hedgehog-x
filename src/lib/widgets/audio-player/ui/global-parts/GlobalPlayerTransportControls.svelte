<script lang="ts">
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';

	interface Props {
		variant: 'desktop' | 'drawer';
		isLiveBroadcast: boolean;
		isBroadcastHost: boolean;
		isBroadcast: boolean;
		hideChapterNavButtons: boolean;
	}

	let { variant, isLiveBroadcast, isBroadcastHost, isBroadcast, hideChapterNavButtons }: Props =
		$props();

	const canUseTransport = $derived(!isLiveBroadcast || isBroadcastHost);
	const showChapterNav = $derived(!isBroadcast && !hideChapterNavButtons);
</script>

{#if variant === 'desktop'}
	<AudioPlayer.ControlGroup class="flex items-center justify-center gap-2 text-center lg:gap-4">
		{#if canUseTransport}
			{#if showChapterNav}<AudioPlayer.SkipBack />{/if}
			<AudioPlayer.Rewind />
		{/if}
		<AudioPlayer.Play />
		{#if canUseTransport}
			<AudioPlayer.FastForward />
			{#if showChapterNav}<AudioPlayer.SkipForward />{/if}
		{/if}
	</AudioPlayer.ControlGroup>
{:else}
	<AudioPlayer.ControlGroup
		class="flex items-center justify-center gap-3 py-1.5 sm:gap-5 max-lg:landscape:gap-2 max-lg:landscape:py-1"
	>
		{#if canUseTransport}
			{#if showChapterNav}
				<AudioPlayer.SkipBack
					class="h-11 w-11 rounded-full max-lg:landscape:h-9 max-lg:landscape:w-9 [&_svg]:size-5"
				/>
			{/if}
			<AudioPlayer.Rewind
				class="h-12 w-12 rounded-full max-lg:landscape:h-10 max-lg:landscape:w-10 [&_svg]:size-6 max-lg:landscape:[&_svg]:size-5"
			/>
		{/if}
		<AudioPlayer.Play
			variant="default"
			class="h-14 w-14 rounded-full shadow-md max-lg:landscape:h-12 max-lg:landscape:w-12 [&_svg]:size-6 max-lg:landscape:[&_svg]:size-5"
		/>
		{#if canUseTransport}
			<AudioPlayer.FastForward
				class="h-12 w-12 rounded-full max-lg:landscape:h-10 max-lg:landscape:w-10 [&_svg]:size-6 max-lg:landscape:[&_svg]:size-5"
			/>
			{#if showChapterNav}
				<AudioPlayer.SkipForward
					class="h-11 w-11 rounded-full max-lg:landscape:h-9 max-lg:landscape:w-9 [&_svg]:size-5"
				/>
			{/if}
		{/if}
	</AudioPlayer.ControlGroup>
{/if}
