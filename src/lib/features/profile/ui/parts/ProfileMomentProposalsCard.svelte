<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		count: number;
	}

	let { count }: Props = $props();
</script>

<section
	id="moment-proposals"
	class="mt-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm"
>
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div class="min-w-0">
			<div class="flex items-center gap-2">
				<Clock class="size-5 text-primary" />
				<h2 class="text-lg font-bold tracking-tight">
					{strings.profile.momentProposalsHeading}
				</h2>
			</div>
			<p class="mt-1 text-sm text-muted-foreground">
				{strings.profile.momentProposalsSubtitle}
			</p>
		</div>
		<Button href={resolve('/profile/moments')} variant="outline" class="gap-2">
			{strings.profile.momentProposalsHeading}
			<span
				class="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums"
			>
				{count}
			</span>
		</Button>
	</div>
</section>
