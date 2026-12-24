<script lang="ts">
	import { Alert } from '$lib/shared/ui/alert';

	interface Props {
		message: string;
	}

	let { message }: Props = $props();
</script>

<Alert variant="error" class="rounded-lg p-3 text-destructive">{message}</Alert>
