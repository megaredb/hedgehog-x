<script lang="ts">
	import { themeState, toggleTheme } from '$lib/features/theme';
	import { Moon, Sun } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { themeToggleMeta } from './parts';
	import type { ThemeResolved } from './parts';

	let {
		resolved,
		onToggle
	}: {
		/** Optional override for specimens; defaults to the shared app theme store. */
		resolved?: ThemeResolved;
		onToggle?: () => void;
	} = $props();

	const current = $derived(resolved ?? themeState.resolved);
	const meta = $derived(themeToggleMeta(current));
</script>

<Button
	type="button"
	variant="outline"
	size="icon"
	aria-label={meta.ariaLabel}
	title={meta.title}
	onclick={onToggle ?? toggleTheme}
	class="border-input bg-background shadow-none hover:bg-accent hover:text-accent-foreground"
>
	{#if current === 'dark'}
		<Sun class="size-5" />
	{:else}
		<Moon class="size-5" />
	{/if}
</Button>
