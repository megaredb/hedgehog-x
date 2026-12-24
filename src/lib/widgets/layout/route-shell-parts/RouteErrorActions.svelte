<script lang="ts">
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import type { RouteErrorKind } from './error-state';

	let { kind, onBack }: { kind: RouteErrorKind; onBack: () => void } = $props();
</script>

<div class="mt-6 flex flex-wrap items-center justify-center gap-3">
	{#if kind === 'offline'}
		<Button size="lg" class="rounded-lg px-4" onclick={onBack}>
			{strings.errors.offlineBack}
		</Button>
		<Button href={resolve('/settings')} size="lg" variant="outline" class="rounded-lg px-4">
			{strings.errors.offlineOpenSettings}
		</Button>
		<Button href={resolve('/')} size="lg" variant="outline" class="rounded-lg px-4">
			{strings.common.backToHome}
		</Button>
	{:else}
		<Button href={resolve('/')} size="lg" class="rounded-lg px-4">
			{strings.common.backToHome}
		</Button>
	{/if}
</div>
