<script lang="ts">
	import { WifiOff } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import CommentsNotice from './CommentsNotice.svelte';

	let { edgeToEdge = false }: { edgeToEdge?: boolean } = $props();
</script>

<CommentsNotice
	icon={WifiOff}
	title={strings.comments.offlineTitle}
	description={strings.comments.offlineDesc}
	{edgeToEdge}
/>
