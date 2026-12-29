<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Headphones } from '@lucide/svelte';
	import type { PresenceUserState } from '$lib/shared/lib/presence';
	import { presenceKindLabel } from './users-page';

	let { presence }: { presence: PresenceUserState } = $props();
</script>

<p
	class="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] {presence.listening
		? 'text-success-700 dark:text-success-300'
		: 'text-muted-foreground'}"
>
	<Headphones class="h-3 w-3 shrink-0" />
	{#if presence.track}
		<span>
			{presence.listening
				? adminStrings.usersListeningPrefix
				: adminStrings.usersPausedPrefix}<strong class="font-medium">{presence.track.title}</strong>
		</span>
		<span class="text-muted-foreground"> · {presenceKindLabel(presence.track.kind)}</span>
	{:else}
		<span>{adminStrings.usersOnlineIdle}</span>
	{/if}
</p>
