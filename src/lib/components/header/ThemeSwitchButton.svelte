<script lang="ts">
	import { themeState, toggleTheme } from '$lib/theme.svelte';
	import { Moon, Sun } from '@lucide/svelte';
</script>

<button
	type="button"
	aria-label={themeState.mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
	title={themeState.mode === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
	onclick={toggleTheme}
	class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
>
	{#if themeState.mode === 'dark'}
		<Sun class="h-5 w-5" />
	{:else}
		<Moon class="h-5 w-5" />
	{/if}
</button>
