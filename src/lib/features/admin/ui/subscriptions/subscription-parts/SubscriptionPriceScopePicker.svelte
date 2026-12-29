<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { priceScopeOptions, type SubscriptionPriceScope } from './subscriptions';

	let { value = $bindable<SubscriptionPriceScope>('new') }: { value?: SubscriptionPriceScope } =
		$props();

	const options = priceScopeOptions(adminStrings.scopeNewOnly, adminStrings.scopeAllActiveManual);
</script>

<div class="flex flex-wrap gap-2">
	{#each options as option (option.value)}
		<label
			class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/5"
		>
			<input type="radio" name="scope" value={option.value} bind:group={value} />
			{option.label}
		</label>
	{/each}
</div>
