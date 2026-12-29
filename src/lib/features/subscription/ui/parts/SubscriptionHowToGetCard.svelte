<script lang="ts">
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { strings } from '$lib/shared/constants';

	interface Props {
		active: boolean;
		price: number;
	}

	let { active, price }: Props = $props();
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="text-base"
			>{active ? strings.subscription.howToExtend : strings.subscription.howToGet}</CardTitle
		>
	</CardHeader>
	<CardContent class="grid gap-3 sm:grid-cols-2">
		<div class="rounded-lg border bg-background p-3">
			<p class="text-xs font-semibold">Boosty</p>
			<p class="mt-1 text-xs text-muted-foreground">
				{strings.subscription.boostyCardDesc}
			</p>
			<p class="mt-2 text-xs text-muted-foreground">
				{strings.subscription.boostyCardHint}
			</p>
		</div>
		<div class="rounded-lg border bg-background p-3">
			<p class="text-xs font-semibold">{strings.subscription.oneTimeDonationTitle}</p>
			<p class="mt-1 text-xs text-muted-foreground">
				{strings.subscription.oneTimeDonationUserDesc(price)}
			</p>
			<p class="mt-2 text-xs text-muted-foreground">
				{strings.subscription.oneTimeCardHint}
			</p>
		</div>
	</CardContent>
</Card>
