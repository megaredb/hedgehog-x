<script lang="ts">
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
	class="relative overflow-hidden rounded-[1.75rem] border border-border/70 bg-card px-5 py-[22px] md:px-[34px] md:py-[30px]"
>
	<h1 class="text-[clamp(2.375rem,4vw,3.25rem)] leading-[0.98] font-extrabold tracking-[-0.045em]">
		{strings.broadcasts.pageTitle}
	</h1>
	<div class="mt-[18px] flex flex-wrap gap-2">
		<span class="rounded-full border border-border px-3 py-[7px] text-xs text-muted-foreground">
			<b class="font-bold text-foreground">{liveCount}</b>
			{strings.broadcasts.statLiveNow}
		</span>
		<span class="rounded-full border border-border px-3 py-[7px] text-xs text-muted-foreground">
			<b class="font-bold text-foreground">{scheduledCount}</b>
			{strings.broadcasts.statScheduled}
		</span>
		<span class="rounded-full border border-border px-3 py-[7px] text-xs text-muted-foreground">
			<b class="font-bold text-foreground">{replayCount}</b>
			{pluralRu(replayCount, ...strings.broadcasts.replayForms)}
		</span>
	</div>
</section>
