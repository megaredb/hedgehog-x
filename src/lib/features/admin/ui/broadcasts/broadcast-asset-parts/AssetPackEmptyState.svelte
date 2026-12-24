<script lang="ts">
	import { Card, CardContent } from '$lib/shared/ui/card';

	interface Props {
		text: string;
	}

	let { text }: Props = $props();
</script>

<Card>
	<CardContent class="py-10 text-center text-sm text-muted-foreground">{text}</CardContent>
</Card>
