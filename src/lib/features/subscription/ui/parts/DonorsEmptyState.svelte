<script lang="ts">
	import { resolve } from '$app/paths';
	import { Heart, Trophy } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { DonorPeriod } from '$lib/entities/donor';

	interface Props {
		period: DonorPeriod;
	}

	let { period }: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center"
>
	<div
		class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground"
	>
		<Trophy class="h-7 w-7" />
	</div>
	<h2 class="text-lg font-semibold text-foreground">
		{period === 'month' ? strings.donors.emptyMonthTitle : strings.donors.emptyAllTitle}
	</h2>
	<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
		{strings.donors.emptyDescription}
	</p>
	<Button href={resolve('/support')} class="mt-6 gap-2">
		<Heart class="h-4 w-4" />
		<span>{strings.donors.supportBtn}</span>
	</Button>
</div>
