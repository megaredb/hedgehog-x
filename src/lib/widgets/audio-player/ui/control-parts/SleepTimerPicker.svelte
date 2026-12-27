<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	import {
		SLEEP_TIMER_PRESETS,
		SLEEP_TIMER_QUICK_PRESETS,
		sleepDurationShortLabel,
		type SleepDuration
	} from './sleep-timer';

	interface Props {
		value: SleepDuration;
		onValueChange: (value: SleepDuration) => void;
	}

	let { value, onValueChange }: Props = $props();

	const ITEM_HEIGHT = 40;
	const VISIBLE_COUNT = 5;
	const listId = $props.id();
	let viewport = $state<HTMLDivElement | null>(null);
	let centeredIndex = $state(0);
	let scrollFrame: number | undefined;

	const selectedIndex = $derived(
		Math.max(
			0,
			SLEEP_TIMER_PRESETS.findIndex((option) => option.value === value)
		)
	);

	$effect(() => {
		const element = viewport;
		if (!element) return;
		const index = Math.max(
			0,
			SLEEP_TIMER_PRESETS.findIndex((option) => option.value === value)
		);
		centeredIndex = index;
		const targetTop = index * ITEM_HEIGHT;
		if (Math.abs(element.scrollTop - targetTop) < ITEM_HEIGHT / 2) return;
		element.scrollTo({ top: targetTop, behavior: 'auto' });
	});

	function handleScroll() {
		if (scrollFrame) return;
		scrollFrame = requestAnimationFrame(() => {
			scrollFrame = undefined;
			const element = viewport;
			if (!element) return;
			const index = Math.max(
				0,
				Math.min(SLEEP_TIMER_PRESETS.length - 1, Math.round(element.scrollTop / ITEM_HEIGHT))
			);
			centeredIndex = index;
			const option = SLEEP_TIMER_PRESETS[index];
			if (option && option.value !== value) onValueChange(option.value);
		});
	}

	function selectIndex(index: number) {
		const safeIndex = Math.max(0, Math.min(SLEEP_TIMER_PRESETS.length - 1, index));
		const option = SLEEP_TIMER_PRESETS[safeIndex];
		if (!option) return;
		centeredIndex = safeIndex;
		onValueChange(option.value);
		viewport?.scrollTo({ top: safeIndex * ITEM_HEIGHT, behavior: 'smooth' });
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			selectIndex(selectedIndex + 1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			selectIndex(selectedIndex - 1);
		} else if (event.key === 'Home') {
			event.preventDefault();
			selectIndex(0);
		} else if (event.key === 'End') {
			event.preventDefault();
			selectIndex(SLEEP_TIMER_PRESETS.length - 1);
		}
	}
</script>

<div class="flex flex-col items-center gap-4 py-4">
	<div class="relative w-full">
		<div
			aria-hidden="true"
			class="pointer-events-none absolute inset-x-0 top-1/2 h-10 -translate-y-1/2 border-y border-border/50"
		></div>
		<div
			bind:this={viewport}
			data-vaul-no-drag
			class="relative no-scrollbar h-[200px] snap-y snap-mandatory overflow-y-auto overscroll-contain px-2"
			tabindex="0"
			role="listbox"
			aria-label="Длительность таймера сна"
			aria-activedescendant="{listId}-option-{centeredIndex}"
			onkeydown={handleKeydown}
			onwheel={(event) => event.stopPropagation()}
			onscroll={handleScroll}
		>
			<div aria-hidden="true" style="height: {((VISIBLE_COUNT - 1) / 2) * ITEM_HEIGHT}px"></div>
			{#each SLEEP_TIMER_PRESETS as option, index (option.value)}
				<button
					type="button"
					id="{listId}-option-{index}"
					role="option"
					aria-selected={option.value === value}
					class={cn(
						'flex h-10 w-full snap-center items-center justify-center rounded-none bg-transparent text-center transition-[color,font-size,opacity] outline-none',
						option.value === value
							? 'text-base font-bold text-primary'
							: cn(
									'text-sm font-medium text-muted-foreground hover:text-foreground',
									'opacity-[0.75]'
								)
					)}
					onclick={() => selectIndex(index)}
				>
					{option.label}
				</button>
			{/each}
			<div aria-hidden="true" style="height: {((VISIBLE_COUNT - 1) / 2) * ITEM_HEIGHT}px"></div>
		</div>
	</div>

	<!-- Quick Preset Buttons -->
	<div class="flex w-full flex-wrap items-center justify-center gap-2 pt-2">
		{#each SLEEP_TIMER_QUICK_PRESETS as preset (preset)}
			<button
				type="button"
				onclick={() => onValueChange(preset)}
				class={cn(
					'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-all',
					value === preset
						? 'border-primary bg-primary text-primary-foreground'
						: 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
				)}
			>
				{sleepDurationShortLabel(preset)}
			</button>
		{/each}
	</div>
</div>
