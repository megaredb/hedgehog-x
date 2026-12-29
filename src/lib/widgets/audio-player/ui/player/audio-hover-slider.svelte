<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button';
	import { Slider } from '$lib/shared/ui/slider';
	import { cn } from '$lib/shared/lib/cn';
	import { setAudioPopoverOpen } from './audio-popover-open.svelte';

	interface Props {
		value: number;
		min: number;
		max: number;
		step: number;
		onValueChange: (value: number) => void;
		onTriggerClick: () => void;
		groupLabel: string;
		triggerLabel: string;
		triggerTitle?: string;
		sliderLabel: string;
		valueText: string;
		trigger: Snippet<[boolean]>;
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		dataSlot?: string;
		onWheel?: (event: WheelEvent) => void;
	}

	let {
		value,
		min,
		max,
		step,
		onValueChange,
		onTriggerClick,
		groupLabel,
		triggerLabel,
		triggerTitle,
		sliderLabel,
		valueText,
		trigger,
		class: className = '',
		size = 'icon',
		variant = 'outline',
		dataSlot,
		onWheel
	}: Props = $props();

	const panelId = $props.id();
	let open = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let suppressFocusOpen = false;

	function clearCloseTimer() {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = null;
		}
	}

	function show() {
		clearCloseTimer();
		open = true;
		setAudioPopoverOpen(panelId, true);
	}

	function hide() {
		clearCloseTimer();
		closeTimer = setTimeout(() => {
			open = false;
			setAudioPopoverOpen(panelId, false);
			closeTimer = null;
		}, 300);
	}

	function handleFocusIn() {
		if (suppressFocusOpen) {
			suppressFocusOpen = false;
			return;
		}
		show();
	}

	function handleFocusOut(event: FocusEvent) {
		const next = event.relatedTarget as Node | null;
		if (next && (event.currentTarget as HTMLElement).contains(next)) return;
		hide();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !open) return;
		event.stopPropagation();
		open = false;
		setAudioPopoverOpen(panelId, false);
		suppressFocusOpen = true;
		triggerEl?.focus({ preventScroll: true });
		queueMicrotask(() => (suppressFocusOpen = false));
	}

	onDestroy(() => {
		clearCloseTimer();
		setAudioPopoverOpen(panelId, false);
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class={cn('relative hidden h-9 min-w-9 shrink-0 md:flex', className)}
	role="group"
	aria-label={groupLabel}
	onmouseenter={show}
	onmouseleave={hide}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onkeydown={handleKeydown}
	onwheel={open ? onWheel : undefined}
	data-slot="audio-hover-slider"
>
	<!-- Invisible sizer mirrors the current trigger content, so a longer speed
	     label can widen the button/pill without clipping. -->
	<span
		class="invisible flex h-9 min-w-9 items-center justify-center px-1.5 whitespace-nowrap"
		aria-hidden="true"
	>
		{@render trigger(open)}
	</span>

	<div
		class={cn(
			'absolute bottom-0 left-1/2 z-50 flex w-full -translate-x-1/2 flex-col items-center rounded-full border transition-[border-color,background-color,box-shadow] duration-200',
			open
				? 'border-border/60 bg-popover shadow-lg'
				: 'border-transparent bg-transparent shadow-none'
		)}
	>
		<div
			id={panelId}
			class={cn(
				'grid w-full overflow-hidden transition-[grid-template-rows,opacity] duration-200 ease-out',
				open ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'
			)}
			role="group"
			aria-label={sliderLabel}
			aria-hidden={!open}
			inert={!open}
		>
			<div class="flex min-h-0 flex-col items-center">
				<span class="pt-2 font-mono text-xs leading-none tabular-nums" aria-hidden="true"
					>{valueText}</span
				>
				<Slider
					type="single"
					orientation="vertical"
					aria-label={sliderLabel}
					aria-valuetext={valueText}
					class="mt-1 mb-2 h-24"
					{min}
					{max}
					{step}
					{value}
					{onValueChange}
				/>
			</div>
		</div>

		<Button
			bind:ref={triggerEl}
			class={cn(
				'h-9 w-full shrink-0 px-1.5',
				open &&
					'border-transparent bg-transparent shadow-none hover:bg-transparent aria-expanded:bg-transparent aria-expanded:hover:bg-transparent dark:border-transparent dark:bg-transparent dark:hover:bg-transparent dark:aria-expanded:bg-transparent dark:aria-expanded:hover:bg-transparent'
			)}
			data-slot={dataSlot}
			{size}
			{variant}
			onclick={onTriggerClick}
			aria-expanded={open}
			aria-controls={panelId}
			aria-label={triggerLabel}
			title={triggerTitle}
		>
			{@render trigger(open)}
		</Button>
	</div>
</div>
