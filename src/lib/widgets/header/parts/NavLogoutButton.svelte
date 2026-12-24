<script lang="ts">
	import { LogOut } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	let {
		variant = 'full',
		onLogout
	}: {
		variant?: 'icon' | 'full';
		onLogout: () => void;
	} = $props();
</script>

{#if variant === 'icon'}
	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="h-9 w-9 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
		onclick={onLogout}
		title={strings.nav.endSession}
		aria-label={strings.nav.endSession}
	>
		<LogOut class="h-4 w-4" />
	</Button>
{:else}
	<Button
		type="button"
		variant="ghost"
		class="h-11 w-full justify-center gap-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
		onclick={onLogout}
	>
		<LogOut class="h-4 w-4" />
		{strings.common.signOut}
	</Button>
{/if}
