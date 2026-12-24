<script lang="ts">
	import '../../../../../layout.css';
	import { DecomposeView } from '$lib/widgets/ui-board/decompose';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<DecomposeView kind={data.kind} id={data.id} />
