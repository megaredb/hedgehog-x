<script lang="ts">
	import SubscriptionPage from '$lib/features/subscription/ui/SubscriptionPage.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<SubscriptionPage {data} {form} />
