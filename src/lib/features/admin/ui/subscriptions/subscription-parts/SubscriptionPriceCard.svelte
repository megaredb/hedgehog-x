<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { Wallet } from '@lucide/svelte';
	import {
		initialPriceInput,
		isPriceSubmittable,
		type SubscriptionPriceScope
	} from './subscriptions';
	import SubscriptionPriceScopePicker from './SubscriptionPriceScopePicker.svelte';

	let { price }: { price: number } = $props();

	let priceValue = $state(untrack(() => initialPriceInput(price)));
	let priceScope = $state<SubscriptionPriceScope>('new');
	let priceSubmitting = $state(false);
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<Wallet class="h-4 w-4 text-primary" />
			{adminStrings.dayPriceTitle}
		</CardTitle>
		<CardDescription>
			{adminStrings.dayPriceDesc(price)}
		</CardDescription>
	</CardHeader>
	<CardContent>
		<form
			method="POST"
			action="?/setPrice"
			use:enhance={() => {
				priceSubmitting = true;
				return async ({ update }) => {
					await update();
					priceSubmitting = false;
				};
			}}
			class="space-y-4"
		>
			<div class="grid gap-3 sm:grid-cols-[180px_1fr] sm:items-end">
				<label class="space-y-1.5 text-xs font-medium">
					{adminStrings.newDayPriceLabel}
					<Input name="newPrice" type="number" min="1" max="100000" bind:value={priceValue} />
				</label>
				<div class="space-y-2">
					<p class="text-xs font-medium">{adminStrings.applyLabel}</p>
					<SubscriptionPriceScopePicker bind:value={priceScope} />
				</div>
			</div>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.scopeAllHint}
			</p>
			<Button
				type="submit"
				size="sm"
				loading={priceSubmitting}
				disabled={priceSubmitting || !isPriceSubmittable(priceValue)}
			>
				{priceSubmitting ? strings.common.saving : adminStrings.changePriceBtn}
			</Button>
		</form>
	</CardContent>
</Card>
