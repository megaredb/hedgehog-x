<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { cn } from '$lib/shared/lib/cn';

	interface Participant {
		id: string;
		name: string;
		image: string | null;
		premium: boolean;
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
	class={cn(
		'flex min-h-0 flex-1 flex-col-reverse gap-1 overflow-y-auto overscroll-contain p-3',
		className
	)}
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
			<UserAvatar
				src={participant.image}
				name={participant.name}
				premium={participant.premium}
				size={32}
				decorative
			/>
			<span class="truncate text-sm">{participant.name}</span>
		</button>
	{:else}
		<p class="py-8 text-center text-xs text-muted-foreground">
			{strings.broadcasts.usersNotFound}
		</p>
	{/each}
</div>
