<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Snippet } from 'svelte';
	import { autosave, autosaveEnhance, type AutosaveStatus } from '$lib/shared/lib/actions/autosave';

	let {
		action = '?/saveFeatureSettings',
		delay = 700,
		onStatusChange,
		children
	}: {
		action?: string;
		delay?: number;
		onStatusChange?: (status: AutosaveStatus) => void;
		children: Snippet;
	} = $props();
</script>

<form
	method="POST"
	{action}
	use:enhance={autosaveEnhance()}
	use:autosave={{ delay, onStatusChange }}
	class="space-y-4"
>
	{@render children()}
</form>
