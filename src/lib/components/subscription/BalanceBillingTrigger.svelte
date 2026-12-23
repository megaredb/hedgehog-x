<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';

	interface Props {
		/** Guests have no subscription record, so there is nothing to bill. */
		enabled: boolean;
	}

	let { enabled }: Props = $props();
	let formEl = $state<HTMLFormElement | null>(null);
	let submitted = false;

	// Balance-to-days conversion moved out of the GET load: it now runs once on a real
	// visit via an explicit POST action (hover preloads no longer trigger billing). The
	// action re-invalidates the load, so summary/balance/events reflect the conversion.
	onMount(() => {
		if (!enabled || submitted) return;
		submitted = true;
		// Wait one tick so the enhance action is attached before submitting: a native
		// form POST would reload the page and the trigger would fire again.
		void tick().then(() => formEl?.requestSubmit());
	});
</script>

<form
	bind:this={formEl}
	method="POST"
	action="?/processBalance"
	use:enhance
	class="hidden"
	aria-hidden="true"
	data-balance-billing-trigger
></form>
