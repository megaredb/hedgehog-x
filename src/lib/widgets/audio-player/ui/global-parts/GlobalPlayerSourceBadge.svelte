<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { ReplayBadge } from '$lib/shared/ui/replay-badge';
	import { LiveBadge } from '$lib/shared/ui/live-badge';
	import type { GlobalPlayerPlaybackSource } from './global-player-model';

	interface Props {
		source: GlobalPlayerPlaybackSource;
		visible?: boolean;
	}

	let { source, visible = true }: Props = $props();
</script>

{#if visible}
	{#if source === 'live'}
		<LiveBadge class="shrink-0" />
	{:else if source === 'replay'}
		<ReplayBadge class="shrink-0" />
	{:else}
		<span
			class="inline-flex shrink-0 items-center rounded-full bg-muted px-1.5 py-0.5 text-xs font-bold tracking-wide text-muted-foreground"
			title={strings.player.regularChapterTitle}>{strings.player.badgeChapterUpper}</span
		>
	{/if}
{/if}
