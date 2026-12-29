<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		activeReactions: Array<[string, number]>;
		myReaction?: string | null;
		canReact: boolean;
		onReact: (emoji: string) => void;
	}

	let { activeReactions, myReaction, canReact, onReact }: Props = $props();
</script>

{#if activeReactions.length > 0}
	<div class="mt-1 flex flex-wrap items-center gap-1">
		{#each activeReactions as [emoji, count] (emoji)}
			{#if canReact}
				<button
					type="button"
					class="rounded-full border px-1.5 py-0.5 text-[10px] leading-none transition {myReaction ===
					emoji
						? 'border-primary/40 bg-primary/15 text-primary'
						: 'border-border/40 bg-background/70 text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => onReact(emoji)}
					aria-label={strings.broadcasts.reactionAria(emoji)}
					aria-pressed={myReaction === emoji}
				>
					{emoji} <span class="text-[9px]">{count}</span>
				</button>
			{:else}
				<span
					class="rounded-full border px-1.5 py-0.5 text-[10px] leading-none {myReaction === emoji
						? 'border-primary/40 bg-primary/15 text-primary'
						: 'border-border/40 bg-background/70 text-muted-foreground'}"
				>
					{emoji} <span class="text-[9px]">{count}</span>
				</span>
			{/if}
		{/each}
	</div>
{/if}
