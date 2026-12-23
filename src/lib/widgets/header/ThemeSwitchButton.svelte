<script lang="ts">
	import { themeState, toggleTheme } from '$lib/features/theme';
	import { Moon, Sun } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
</script>

<button
	type="button"
	aria-label={themeState.resolved === 'dark'
		? strings.nav.enableLightTheme
		: strings.nav.enableDarkTheme}
	title={themeState.resolved === 'dark' ? strings.nav.lightTheme : strings.nav.darkTheme}
	onclick={toggleTheme}
	class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
>
	{#if themeState.resolved === 'dark'}
		<Sun class="h-5 w-5" />
	{:else}
		<Moon class="h-5 w-5" />
	{/if}
</button>
