<script lang="ts">
	import { onMount } from 'svelte';
	import { Share, Share2 } from '@lucide/svelte';
	import { isAppleDevice } from '$lib/shared/lib/utils';

	interface Props {
		class?: string;
	}

	let { class: className = 'h-4 w-4' }: Props = $props();
	let isApple = $state(false);

	onMount(() => {
		isApple = isAppleDevice();
	});
</script>

{#if isApple}
	<Share class={className} aria-hidden="true" />
{:else}
	<Share2 class={className} aria-hidden="true" />
{/if}
