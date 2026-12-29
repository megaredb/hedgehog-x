<script lang="ts">
	import {
		subscriptionStatusClass,
		subscriptionStatusLabel,
		type UserSubscription
	} from './users-page';

	let {
		summary,
		padding = 'px-1.5'
	}: { summary: UserSubscription | null | undefined; padding?: 'px-1.5' | 'px-2' } = $props();
</script>

<span
	class="rounded-full border {padding} py-0.5 text-[10px] font-semibold {subscriptionStatusClass(
		summary
	)}">{subscriptionStatusLabel(summary)}</span
>
