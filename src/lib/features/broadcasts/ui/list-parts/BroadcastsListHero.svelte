<script lang="ts">
	import { Radio } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';

	interface Props {
		liveCount: number;
		scheduledCount: number;
		replayCount: number;
	}

	let { liveCount, scheduledCount, replayCount }: Props = $props();
</script>

<section
	class="relative overflow-hidden rounded-[2rem] border border-border/60 bg-card p-6 md:p-10"
>
	<div class="relative z-10 max-w-2xl">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-xs font-bold tracking-wide text-red-700 uppercase dark:text-red-400"
		>
			<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500"></span>
			{strings.broadcasts.heroBadge}
		</div>
		<h1 class="type-page-title mt-4">
			{strings.broadcasts.pageTitle}
		</h1>
		<p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
			{strings.broadcasts.heroDescription}
		</p>
		<div class="mt-6 flex flex-wrap gap-2">
			<span class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
				<span class="font-bold text-foreground">{liveCount}</span>
				<span class="text-muted-foreground">{strings.broadcasts.statLiveNow}</span>
			</span>
			<span class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
				<span class="font-bold text-foreground">{scheduledCount}</span>
				<span class="text-muted-foreground">{strings.broadcasts.statScheduled}</span>
			</span>
			<span class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs">
				<span class="font-bold text-foreground">{replayCount}</span>
				<span class="text-muted-foreground"
					>{pluralRu(replayCount, ...strings.broadcasts.replayForms)}</span
				>
			</span>
		</div>
	</div>
	<Radio class="pointer-events-none absolute -right-8 -bottom-12 h-56 w-56 text-foreground/3" />
</section>
