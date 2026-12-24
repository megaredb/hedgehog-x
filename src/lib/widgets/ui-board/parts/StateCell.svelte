<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		state,
		force,
		children,
		class: className = ''
	}: { state: string; force?: string | null; children: Snippet; class?: string } = $props();
	const forced = $derived(
		force === undefined
			? ['hover', 'focus', 'pressed', 'selected'].includes(state)
				? state
				: undefined
			: (force ?? undefined)
	);
</script>

<div class="ub-state {className}" data-state={state} data-force={forced}>
	<code class="ub-state-label">{state}</code>
	<div class="ub-state-stage">
		{@render children()}
	</div>
</div>
