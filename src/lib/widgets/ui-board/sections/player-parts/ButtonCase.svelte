<script lang="ts">
	import { Bookmark, Download, Play } from '@lucide/svelte';
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import { strings } from '$lib/shared/constants';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';

	let {
		variant = 'ghost',
		size = 'icon',
		disabled = false,
		icon = 'bookmark'
	}: {
		variant?: ButtonVariant;
		size?: ButtonSize;
		disabled?: boolean;
		icon?: 'bookmark' | 'download' | 'play';
	} = $props();

	const label = $derived(
		icon === 'download'
			? strings.player.downloadOffline
			: icon === 'play'
				? strings.player.play
				: strings.player.addBookmark
	);
</script>

<Player.AudioPlayerButton {variant} {size} {disabled} {label}>
	{#if icon === 'bookmark'}
		<Bookmark class="size-4" aria-hidden="true" />
	{:else if icon === 'download'}
		<Download class="size-4" aria-hidden="true" />
	{:else}
		<Play class="size-4" fill="currentColor" aria-hidden="true" />
	{/if}
</Player.AudioPlayerButton>
