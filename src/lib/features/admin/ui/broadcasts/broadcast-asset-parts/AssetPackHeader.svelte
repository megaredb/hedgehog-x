<script lang="ts">
	import { CardTitle } from '$lib/shared/ui/card';
	import AssetPackCover from './AssetPackCover.svelte';
	import type { AssetPackCoverData } from './asset-models';

	interface Props {
		kind: 'sticker' | 'gif';
		title: string;
		subtitle: string;
		cover: AssetPackCoverData | null;
		badge?: string | null;
	}

	let { kind, title, subtitle, cover, badge = null }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-3">
	<AssetPackCover
		{kind}
		mediaUrl={cover?.url ?? null}
		mediaType={cover?.mediaType}
		alt={title}
		size="lg"
	/>
	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap items-center gap-2">
			<CardTitle class="text-base">{title}</CardTitle>
			{#if badge}
				<span
					class="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
					>{badge}</span
				>
			{/if}
		</div>
		<p class="text-xs text-muted-foreground">{subtitle}</p>
	</div>
</div>
