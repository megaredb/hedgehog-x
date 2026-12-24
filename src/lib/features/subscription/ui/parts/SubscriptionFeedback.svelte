<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface SubscriptionFeedbackView {
		error?: string | null;
		success?: boolean | null;
		warning?: boolean | null;
		message?: string | null;
	}

	let { form }: { form: SubscriptionFeedbackView | null } = $props();
</script>

{#if form?.error}
	<div
		class="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
		role="alert"
	>
		{form.error}
	</div>
{:else if form?.success}
	<div
		class={form.warning
			? 'rounded-lg border border-warning-500/30 bg-warning-500/10 p-3 text-sm text-warning-900 dark:text-warning-100'
			: 'rounded-lg border border-success-500/30 bg-success-500/10 p-3 text-sm text-success-700 dark:text-success-300'}
		role="status"
	>
		{form.message ?? strings.subscription.doneFallback}
	</div>
{/if}
