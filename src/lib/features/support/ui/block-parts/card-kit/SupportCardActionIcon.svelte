<script lang="ts">
	import type { Snippet } from 'svelte';

	let { tone = 'onDark', children }: { tone?: 'onDark' | 'onLight'; children: Snippet } = $props();
</script>

<span
	class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm {tone ===
	'onDark'
		? 'border-white/30 bg-white/20 text-white'
		: 'border-slate-900/15 bg-white/50 text-slate-800'}"
>
	{@render children()}
</span>
