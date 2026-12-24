<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/cn';

	let {
		target = 'main-content',
		label = strings.layout.skipToContent,
		class: className = ''
	}: { target?: string; label?: string; class?: string } = $props();
</script>

<a class={cn('skip-link', className)} href={`#${target}`}>{label}</a>
