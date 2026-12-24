<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { GlobalPlayerPlaybackSource } from './global-player-model';

	interface Props {
		source: GlobalPlayerPlaybackSource;
		visible?: boolean;
	}

	let { source, visible = true }: Props = $props();
</script>

{#if visible}
	<span
		class="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-xs font-bold tracking-wide {source ===
		'live'
			? 'bg-red-500/15 text-red-500'
			: source === 'replay'
				? 'bg-warning-500/15 text-warning-600 dark:text-warning-400'
				: 'bg-muted text-muted-foreground'}"
		title={source === 'regular' ? strings.player.regularChapterTitle : undefined}
		>{source === 'live'
			? 'LIVE'
			: source === 'replay'
				? strings.broadcasts.badgeReplayUpper
				: strings.player.badgeChapterUpper}</span
	>
{/if}
