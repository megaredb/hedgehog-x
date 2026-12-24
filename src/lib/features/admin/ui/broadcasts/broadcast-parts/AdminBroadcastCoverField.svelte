<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';

	let { value = $bindable('') }: { value?: string } = $props();
</script>

<ImageField
	urlField="coverUrl"
	bind:value
	label={adminStrings.broadcastsCoverLabel}
	hint={adminStrings.broadcastsCoverHint}
	aspect="wide"
/>
