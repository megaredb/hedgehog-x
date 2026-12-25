<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { Alert } from '$lib/shared/ui/alert';

	interface SubscriptionFeedbackView {
		error?: string | null;
		success?: boolean | null;
		warning?: boolean | null;
		message?: string | null;
	}

	let { form }: { form: SubscriptionFeedbackView | null } = $props();
</script>

{#if form?.error}
	<Alert variant="error">{form.error}</Alert>
{:else if form?.success}
	<Alert variant={form.warning ? 'warning' : 'success'}>
		{form.message ?? strings.subscription.doneFallback}
	</Alert>
{/if}
