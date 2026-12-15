<script lang="ts">
	import { strings } from '$lib/constants/strings';

	interface Participant {
		id: string;
		name: string;
		image: string | null;
	}

	interface Props {
		participants: Participant[];
		activeIndex: number;
		onHover: (index: number) => void;
		onSelect: (name: string) => void;
		className?: string;
	}

	let { participants, activeIndex, onHover, onSelect, className = '' }: Props = $props();
</script>

<div
	class="flex min-h-0 flex-1 flex-col-reverse gap-1 overflow-y-auto overscroll-contain p-3 {className}"
>
	{#each participants as participant, index (participant.id)}
		<button
			type="button"
			class="flex items-center gap-2 rounded-xl px-2 py-2 text-left transition {activeIndex ===
			index
				? 'bg-muted'
				: 'hover:bg-muted/60'}"
			onmouseenter={() => onHover(index)}
			onclick={() => onSelect(participant.name)}
		>
			<span
				class="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-bold"
				>{participant.name.charAt(0).toUpperCase()}{#if participant.image}<img
						src={participant.image}
						alt=""
						class="absolute inset-0 h-full w-full object-cover"
						loading="lazy"
						onerror={(event) => event.currentTarget.remove()}
					/>{/if}</span
			>
			<span class="truncate text-sm">{participant.name}</span>
		</button>
	{:else}
		<p class="py-8 text-center text-xs text-muted-foreground">
			{strings.broadcasts.usersNotFound}
		</p>
	{/each}
</div>
