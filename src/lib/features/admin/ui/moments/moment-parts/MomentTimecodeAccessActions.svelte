<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button } from '$lib/shared/ui/button';
	import { ShieldBan, ShieldCheck } from '@lucide/svelte';
	import { nextTimecodeAccess, timecodeAccessLabel } from './moments';

	let { userId, access }: { userId: string; access: string } = $props();

	const targets = ['whitelist', 'blacklist'] as const;
</script>

<div class="flex flex-wrap items-center gap-1.5">
	{#each targets as target (target)}
		<form method="POST" action="?/setTimecodeAccess" use:enhance>
			<input type="hidden" name="userId" value={userId} />
			<input type="hidden" name="timecodeAccess" value={nextTimecodeAccess(access, target)} />
			<Button
				type="submit"
				size="sm"
				variant={access === target
					? target === 'whitelist'
						? 'secondary'
						: 'destructive'
					: 'outline'}
				class="h-7 gap-1 text-[11px]"
			>
				{#if target === 'whitelist'}
					<ShieldCheck class="h-3.5 w-3.5" />
				{:else}
					<ShieldBan class="h-3.5 w-3.5" />
				{/if}
				{timecodeAccessLabel(access, target)}
			</Button>
		</form>
	{/each}
</div>
