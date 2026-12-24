<script lang="ts">
	import type { Snippet } from 'svelte';
	import { boardVisibility, type BoardProvenance } from './board-visibility.svelte';
	let {
		state,
		force,
		provenance,
		children,
		class: className = ''
	}: {
		state: string;
		force?: string | null;
		provenance?: BoardProvenance;
		children: Snippet;
		class?: string;
	} = $props();
	const forced = $derived(
		force === undefined
			? ['hover', 'focus', 'pressed', 'selected'].includes(state)
				? state
				: undefined
			: (force ?? undefined)
	);
	const kind = $derived(provenance ?? (forced ? 'forced' : state === 'default' ? 'real' : 'mock'));
	const label = $derived(kind === 'real' ? 'real' : kind === 'forced' ? 'forced' : 'mock');
	const title = $derived(
		kind === 'real'
			? 'Реальное состояние компонента/пропса'
			: kind === 'forced'
				? 'CSS-состояние есть, но на доске форсировано общим оверлеем'
				: 'Состояние/композиция придуманы для доски'
	);
</script>

<!-- Kept mounted: switching a provenance bucket off only hides the cell with
     visibility/opacity/pointer-events, so the board geometry never jumps. -->
<div
	class="ub-state {className}"
	class:ub-vis-off={boardVisibility[kind] === false}
	data-state={state}
	data-force={forced}
	data-provenance={kind}
>
	<div class="ub-state-meta">
		<code class="ub-state-label">{state}</code>
		<span class="ub-provenance {label}" {title}>{label}</span>
	</div>
	<div class="ub-state-stage">
		{@render children()}
	</div>
</div>
