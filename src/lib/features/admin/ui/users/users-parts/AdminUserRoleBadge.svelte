<script lang="ts">
	import { roleBadgeClass, roleBadgeLabel } from './users-page';

	let { role }: { role: string } = $props();
	const label = $derived(roleBadgeLabel(role));
</script>

{#if label}
	<span class="rounded-full border px-1.5 py-0.5 text-[10px] font-semibold {roleBadgeClass(role)}"
		>{label}</span
	>
{/if}
