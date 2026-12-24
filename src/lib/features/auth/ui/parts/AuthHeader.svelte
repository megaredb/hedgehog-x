<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		signedIn?: boolean;
		userName?: string | null;
	}

	let { signedIn = false, userName = null }: Props = $props();
</script>

<div class="space-y-2 text-center">
	<h1 class="text-2xl font-bold tracking-tight">
		{signedIn ? strings.auth.loggedInHeading : strings.auth.heading}
	</h1>
	<p class="text-sm text-muted-foreground">
		{#if signedIn}
			{strings.auth.loggedInSubtitle(userName ?? '')}
		{:else}
			{strings.auth.subtitle}
		{/if}
	</p>
</div>
