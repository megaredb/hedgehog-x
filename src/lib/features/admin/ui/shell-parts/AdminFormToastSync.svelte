<script lang="ts">
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { adminFormFeedback } from './admin-form-feedback';

	let { form, pathname }: { form: unknown; pathname: string } = $props();

	let lastForm: unknown;

	$effect(() => {
		const currentForm = form;
		if (currentForm === lastForm) return;
		lastForm = currentForm;
		const feedback = adminFormFeedback(currentForm, pathname);
		if (!feedback) return;
		if (feedback.kind === 'error') adminToast.error(feedback.text);
		else adminToast.success(feedback.text);
	});
</script>
