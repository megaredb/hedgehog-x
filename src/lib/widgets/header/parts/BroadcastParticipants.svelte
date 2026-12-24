<script lang="ts">
	import { UserAvatar } from '$lib/shared/ui/common';
	import type { BroadcastParticipant } from './types';

	let {
		participants,
		listeners,
		live = false
	}: {
		participants: BroadcastParticipant[];
		listeners: number;
		live?: boolean;
	} = $props();
</script>

{#if participants.length > 0}
	<div class="mt-1 flex items-center gap-1.5">
		<div class="flex -space-x-1.5">
			{#each participants.slice(0, 3) as participant (participant.id)}
				<UserAvatar
					src={participant.image}
					name={participant.name}
					premium={participant.premium}
					size={18}
					title={participant.name}
					loading="lazy"
				/>
			{/each}
		</div>
		{#if listeners > 3}
			<span class="text-[8px] font-semibold {live ? 'text-white' : 'text-muted-foreground'}"
				>+{listeners - 3}</span
			>
		{/if}
	</div>
{/if}
