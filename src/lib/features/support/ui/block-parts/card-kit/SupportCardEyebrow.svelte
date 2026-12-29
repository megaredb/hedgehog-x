<script lang="ts">
	import type { Snippet } from 'svelte';

	let { tone = 'onDark', children }: { tone?: 'onDark' | 'onLight'; children: Snippet } = $props();
</script>

<p
	class="text-[10px] font-semibold tracking-[0.16em] uppercase {tone === 'onDark'
		? 'text-white/70'
		: 'text-slate-900/60'}"
>
	{@render children()}
</p>
