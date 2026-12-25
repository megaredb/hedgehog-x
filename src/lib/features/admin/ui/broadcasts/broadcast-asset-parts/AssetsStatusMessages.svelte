<script lang="ts">
	import { Alert } from '$lib/shared/ui/alert';

	interface Props {
		error: string;
		ok: string;
	}

	let { error, ok }: Props = $props();
</script>

{#if error}<Alert variant="error">{error}</Alert>{/if}
{#if ok}<Alert variant="success">{ok}</Alert>{/if}
