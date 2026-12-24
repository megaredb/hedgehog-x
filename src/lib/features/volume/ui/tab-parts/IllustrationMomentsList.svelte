<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import { illustrationSpoilerTextClass, type IllustrationTiming } from './illustrations-view';

	interface Props {
		moments: IllustrationTiming[];
		locked: boolean;
	}

	let { moments, locked }: Props = $props();
</script>

<ul class="space-y-1">
	{#each moments as moment (`${moment.chapterId}:${moment.showAtSeconds}:${moment.title}`)}
		<li class="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
			<span class="shrink-0 font-mono text-[10px] text-primary tabular-nums">
				{formatDuration(moment.showAtSeconds)}
			</span>
			<span class="line-clamp-2 min-w-0 flex-1 {illustrationSpoilerTextClass(locked)}">
				{moment.title}
			</span>
		</li>
	{/each}
</ul>
