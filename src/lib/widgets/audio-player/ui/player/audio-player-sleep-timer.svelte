<script lang="ts">
	import { Moon, Timer, TimerOff } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import * as Tooltip from '$lib/shared/ui/tooltip/index.js';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button/index.js';
	import { strings } from '$lib/shared/constants';
	import {
		SleepTimerPicker,
		isSleepTimerActive,
		sleepTimerSubmitLabel,
		sleepTimerTooltip,
		type SleepDuration
	} from '$lib/widgets/audio-player/ui/control-parts';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	let isOpen = $state(false);
	let selectedDuration = $state<SleepDuration>(30);

	const timerState = $derived({
		endsAt: audioStore.sleepTimerEndsAt,
		endOnTrack: audioStore.sleepTimerEndOnTrack,
		remainingSec: audioStore.sleepTimerRemainingSec
	});

	const isTimerActive = $derived(isSleepTimerActive(timerState));
	const tooltipLabel = $derived(sleepTimerTooltip(timerState));

	function handleStartTimer() {
		audioStore.startSleepTimer(selectedDuration);
		isOpen = false;
	}

	function handleCancelTimer() {
		audioStore.cancelSleepTimer();
		isOpen = false;
	}
</script>

<BaseModal
	mobileDrawer
	bind:open={isOpen}
	title={strings.player.sleepTimer}
	description={strings.player.sleepTimerDesc}
>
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

	<SleepTimerPicker
		value={selectedDuration}
		onValueChange={(value) => (selectedDuration = value)}
	/>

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
			{sleepTimerSubmitLabel(isTimerActive)}
		</Button>
	{/snippet}
</BaseModal>
