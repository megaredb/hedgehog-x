<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { ChatMuteEntry } from '$lib/entities/chat';
	import { formatMuteUntil } from './info-panel-format';

	interface Props {
		mutedUsers: ChatMuteEntry[];
		onUnmuteUser?: (userId: string) => void;
	}

	let { mutedUsers, onUnmuteUser }: Props = $props();
</script>

{#if mutedUsers.length > 0}
	<div class="mt-4">
		<div class="flex items-center justify-between gap-2">
			<h3 class="text-xs font-bold">{strings.broadcasts.mutedInChatHeading}</h3>
			<span
				class="rounded-full bg-warning-500/15 px-2 py-0.5 text-[10px] font-semibold text-warning-600 dark:text-warning-300"
			>
				{mutedUsers.length}
			</span>
		</div>
		<div class="mt-2 space-y-1.5">
			{#each mutedUsers as entry (entry.userId)}
				<div
					class="flex items-center justify-between gap-2 rounded-lg border border-border/40 bg-muted/20 px-2.5 py-1.5"
				>
					<div class="min-w-0 flex-1">
						<p class="truncate text-xs font-medium">{entry.name}</p>
						<p class="text-[10px] text-muted-foreground">{formatMuteUntil(entry.expiresAt)}</p>
					</div>
					{#if onUnmuteUser}
						<Button
							type="button"
							variant="outline"
							size="sm"
							class="h-7 shrink-0 px-2 text-[11px]"
							onclick={() => onUnmuteUser(entry.userId)}
						>
							{strings.broadcasts.unmuteShortBtn}
						</Button>
					{/if}
				</div>
			{/each}
		</div>
	</div>
{/if}
