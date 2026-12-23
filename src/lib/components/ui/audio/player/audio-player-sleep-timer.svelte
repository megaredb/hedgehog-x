<script lang="ts">
	import { Moon, Timer, TimerOff } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { cn } from '$lib/utils.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/components/ui/button/index.js';
	import { WheelPicker, type WheelPickerOption } from '@uinstinct/svelte-wheel-picker';
	import { strings } from '$lib/constants/strings';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	type SleepDuration = number | 'end_of_track';

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	let isOpen = $state(false);
	let selectedDuration = $state<SleepDuration>(30);

	const PRESETS: WheelPickerOption<SleepDuration>[] = [
		{ value: 5, label: strings.player.sleep5Min },
		{ value: 10, label: strings.player.sleep10Min },
		{ value: 15, label: strings.player.sleep15Min },
		{ value: 20, label: strings.player.sleep20Min },
		{ value: 25, label: strings.player.sleep25Min },
		{ value: 30, label: strings.player.sleep30Min },
		{ value: 45, label: strings.player.sleep45Min },
		{ value: 60, label: strings.player.sleep60Min },
		{ value: 90, label: strings.player.sleep90Min },
		{ value: 120, label: strings.player.sleep120Min },
		{ value: 'end_of_track', label: strings.player.sleepEndOfChapter }
	];

	const QUICK_PRESETS: SleepDuration[] = [15, 30, 60, 'end_of_track'];

	function formatRemaining(totalSec: number): string {
		const h = Math.floor(totalSec / 3600);
		const m = Math.floor((totalSec % 3600) / 60);
		const s = totalSec % 60;
		const pad = (n: number) => n.toString().padStart(2, '0');
		if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
		return `${pad(m)}:${pad(s)}`;
	}

	const isTimerActive = $derived(
		audioStore.sleepTimerEndsAt !== null || audioStore.sleepTimerEndOnTrack
	);

	const activeLabel = $derived.by(() => {
		if (audioStore.sleepTimerEndOnTrack) return strings.player.sleepUntilEndOfChapter;
		if (audioStore.sleepTimerEndsAt) return formatRemaining(audioStore.sleepTimerRemainingSec);
		return null;
	});

	const tooltipLabel = $derived(
		isTimerActive ? strings.player.sleepTimerTooltip(activeLabel ?? '') : strings.player.sleepTimer
	);

	function handleStartTimer() {
		audioStore.startSleepTimer(selectedDuration);
		isOpen = false;
	}

	function handleCancelTimer() {
		audioStore.cancelSleepTimer();
		isOpen = false;
	}
</script>

<BaseModal bind:open={isOpen}>
	{#snippet trigger()}
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props: tooltipProps })}
					<Dialog.Trigger {...tooltipProps}>
						{#snippet child({ props: dialogProps })}
							<Button
								class={cn(
									'hidden items-center transition-all md:flex',
									isTimerActive &&
										'border-primary bg-primary/10 font-mono font-medium text-primary',
									className
								)}
								data-slot="audio-sleep-timer-button"
								aria-label={tooltipLabel}
								size={isTimerActive ? 'default' : size}
								{variant}
								{...dialogProps}
							>
								<Moon class={cn('size-4 shrink-0', isTimerActive && 'fill-primary')} />
							</Button>
						{/snippet}
					</Dialog.Trigger>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content sideOffset={4}>{tooltipLabel}</Tooltip.Content>
		</Tooltip.Root>
	{/snippet}

	{#snippet header()}
		<Dialog.Header class="min-w-0 shrink-0 pr-8">
			<Dialog.Title class="flex items-center gap-2 text-xl">
				<Timer class="size-5 text-primary" />
				{strings.player.sleepTimer}
			</Dialog.Title>
			<Dialog.Description>
				{strings.player.sleepTimerDesc}
			</Dialog.Description>
		</Dialog.Header>
	{/snippet}

	<!-- 3D Cylindrical Wheel Picker -->
	<div class="flex flex-col items-center gap-4 py-4">
		<WheelPicker
			options={PRESETS}
			value={selectedDuration}
			onValueChange={(val: SleepDuration | undefined) => {
				if (val !== undefined) selectedDuration = val;
			}}
			cylindrical={true}
			optionItemHeight={40}
			classNames={{
				wrapper: 'w-full rounded-md bg-muted/20 border border-border/50',
				option: 'font-mono font-semibold transition-colors',
				selection: 'bg-primary/10 border-y border-primary/40 rounded-sm'
			}}
		/>

		<!-- Quick Preset Buttons -->
		<div class="flex w-full flex-wrap items-center justify-center gap-2 pt-2">
			{#each QUICK_PRESETS as preset (preset)}
				<button
					type="button"
					onclick={() => (selectedDuration = preset)}
					class={cn(
						'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-all',
						selectedDuration === preset
							? 'border-primary bg-primary text-primary-foreground'
							: 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
					)}
				>
					{preset === 'end_of_track'
						? strings.player.sleepEndOfChapter
						: strings.player.sleepMinShort(preset)}
				</button>
			{/each}
		</div>
	</div>

	{#snippet footer()}
		{#if isTimerActive}
			<Button
				variant="outline"
				onclick={handleCancelTimer}
				class="gap-2 text-destructive hover:bg-destructive/10"
			>
				<TimerOff class="size-4" />
				{strings.player.sleepResetBtn}
			</Button>
		{/if}

		<Button onclick={handleStartTimer} class="gap-2">
			<Timer class="size-4" />
			{isTimerActive ? strings.player.sleepUpdateBtn : strings.player.sleepStartBtn}
		</Button>
	{/snippet}
</BaseModal>
