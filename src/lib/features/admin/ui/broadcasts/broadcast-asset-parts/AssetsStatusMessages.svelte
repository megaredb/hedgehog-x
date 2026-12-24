<script lang="ts">
	interface Props {
		error: string;
		ok: string;
	}

	let { error, ok }: Props = $props();
</script>

{#if error}<p class="text-sm text-destructive" role="alert">{error}</p>{/if}
{#if ok}<p class="text-sm text-success-600" role="status">{ok}</p>{/if}
