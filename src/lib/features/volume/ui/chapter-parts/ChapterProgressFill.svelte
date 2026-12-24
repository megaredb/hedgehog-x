<script lang="ts">
	interface Props {
		percent: number;
		isCurrent: boolean;
		enabled: boolean;
	}
	let { percent, isCurrent, enabled }: Props = $props();
</script>

{#if enabled && percent > 0}
	<div
		class="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150 {isCurrent
			? 'bg-primary/10'
			: 'bg-primary/5'}"
		style="width: {percent}%;"
	></div>
{/if}
