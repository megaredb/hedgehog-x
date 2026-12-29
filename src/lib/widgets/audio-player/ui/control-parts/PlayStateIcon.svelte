<script lang="ts">
	import { Loader2, Pause, Play } from '@lucide/svelte';

	interface Props {
		loading: boolean;
		playing: boolean;
	}

	let { loading, playing }: Props = $props();
</script>

{#if loading}
	<Loader2 class="animate-spin group-hover/play:hidden" />
	{#if playing}
		<Pause class="hidden group-hover/play:block" fill="currentColor" />
	{:else}
		<Play class="hidden group-hover/play:block" fill="currentColor" />
	{/if}
{:else if playing}
	<Pause fill="currentColor" />
{:else}
	<Play fill="currentColor" />
{/if}
