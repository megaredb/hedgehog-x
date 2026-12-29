<script lang="ts">
	import { LogOut, WifiOff } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		signedIn: boolean;
		online: boolean;
		onSignOut: () => void | Promise<void>;
	}

	let { signedIn, online, onSignOut }: Props = $props();
</script>

<div class="flex items-start justify-between gap-4">
	<div>
		<h1 class="text-3xl font-bold tracking-tight">{strings.profile.heading}</h1>
		<p class="mt-2 text-muted-foreground">{strings.profile.subtitle}</p>
	</div>
	{#if signedIn}
		<Button variant="outline" size="sm" class="gap-1.5" onclick={() => void onSignOut()}>
			<LogOut class="h-4 w-4" />
			{strings.common.signOut}
		</Button>
	{/if}
</div>

{#if !online}
	<div
		class="mt-4 flex items-center gap-2 rounded-xl border border-warning-500/30 bg-warning-500/10 p-3 text-sm text-warning-600 dark:text-warning-400"
	>
		<WifiOff class="size-4 shrink-0" />
		<span>{strings.profile.offlineNotice}</span>
	</div>
{/if}
