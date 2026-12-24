<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	import RouteErrorActions from './RouteErrorActions.svelte';
	import RouteErrorContent from './RouteErrorContent.svelte';
	import type { RouteErrorView } from './error-state';

	let {
		view,
		onBack,
		class: className = ''
	}: { view: RouteErrorView; onBack: () => void; class?: string } = $props();
</script>

<div
	class={cn(
		'layout-content flex min-h-[60vh] flex-col items-center justify-center py-16 text-center',
		className
	)}
>
	<RouteErrorContent {view} />
	<RouteErrorActions kind={view.kind} {onBack} />
</div>
