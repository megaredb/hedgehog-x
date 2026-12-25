<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	import { padPickerPart } from '$lib/shared/ui/date-time-picker-utils';

	interface Props {
		column: 'hours' | 'minutes';
		label: string;
		values: readonly number[];
		active: number;
		isDisabled: (value: number) => boolean;
		onselect: (value: number) => void;
		ariaLabel: (value: number) => string;
	}

	let { column, label, values, active, isDisabled, onselect, ariaLabel }: Props = $props();
</script>

<div class="min-w-0 text-center">
	<p class="mb-1 text-[10px] text-muted-foreground">{label}</p>
	<div
		data-time-column={column}
		class="time-mini-scroll relative max-h-64 overflow-y-auto overscroll-contain rounded-full border border-border/70 bg-background p-1"
	>
		{#each values as value (value)}
			{@const disabled = isDisabled(value)}
			{@const selected = active === value}
			<button
				type="button"
				{disabled}
				data-active={selected}
				aria-label={ariaLabel(value)}
				aria-pressed={selected}
				class={cn(
					'flex h-8 w-full items-center justify-center rounded-full px-2 text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-35 max-sm:min-h-11',
					selected
						? 'bg-primary font-semibold text-primary-foreground'
						: 'text-muted-foreground hover:bg-muted'
				)}
				onclick={() => onselect(value)}
			>
				{padPickerPart(value)}
			</button>
		{/each}
	</div>
</div>

<style>
	.time-mini-scroll {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	.time-mini-scroll::-webkit-scrollbar {
		display: none;
	}
</style>
