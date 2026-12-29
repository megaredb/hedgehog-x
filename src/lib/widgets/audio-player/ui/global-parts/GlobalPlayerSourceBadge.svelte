<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { ReplayBadge } from '$lib/shared/ui/replay-badge';
	import type { GlobalPlayerPlaybackSource } from './global-player-model';

	interface Props {
		source: GlobalPlayerPlaybackSource;
		visible?: boolean;
	}

	let { source, visible = true }: Props = $props();
</script>

{#if visible}
	{#if source === 'replay'}
		<ReplayBadge class="shrink-0" />
	{:else}
		<span
			class="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-xs font-bold tracking-wide {source ===
			'live'
				? 'bg-red-500/15 text-red-500'
				: 'bg-muted text-muted-foreground'}"
			title={source === 'regular' ? strings.player.regularChapterTitle : undefined}
			>{source === 'live' ? 'LIVE' : strings.player.badgeChapterUpper}</span
		>
	{/if}
{/if}
