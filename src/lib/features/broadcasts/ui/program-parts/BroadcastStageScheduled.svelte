<script lang="ts">
	import { Play } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		countdownLabel: string;
		scheduledAtLabel: string;
		timeUntilStart: number;
		autoStart: boolean;
		canManage: boolean;
		broadcastTitle?: string;
		hostName?: string;
		onStartBroadcast: () => void;
	}

	let {
		countdownLabel,
		scheduledAtLabel,
		timeUntilStart,
		autoStart,
		canManage,
		broadcastTitle = '',
		hostName = '',
		onStartBroadcast
	}: Props = $props();
</script>

<div
	class="absolute top-1/2 left-1/2 z-20 w-[min(88vw,32rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-white/20 bg-black/55 px-5 py-6 text-center text-white shadow-2xl backdrop-blur-md sm:px-8 sm:py-8"
>
	<p class="text-[10px] font-bold tracking-[0.18em] text-white/75 uppercase">
		{strings.broadcasts.beforeBroadcastStart}
	</p>
	{#if broadcastTitle}
		<p class="mt-1 line-clamp-1 text-sm font-bold text-white sm:hidden portrait:line-clamp-1">
			{broadcastTitle}{#if hostName}
				· <span class="font-normal text-white/70">{hostName}</span>{/if}
		</p>
	{/if}
	<p class="mt-2 font-mono text-4xl font-black tracking-tight tabular-nums sm:text-6xl">
		{countdownLabel}
	</p>
	<p class="mt-3 text-xs text-white/75 sm:text-sm">{scheduledAtLabel}</p>
	{#if timeUntilStart <= 0}
		{#if autoStart}
			<p class="mt-2 text-[10px] text-white/60">
				{strings.broadcasts.startingBroadcastEllipsis}
			</p>
		{:else}
			<p class="mx-auto mt-2 max-w-xs text-xs leading-snug text-white/80" role="status">
				{strings.broadcasts.autoStartWaitingStage}
			</p>
		{/if}
	{/if}
	{#if canManage}
		<Button size="sm" class="mt-4 gap-1.5" onclick={onStartBroadcast}>
			<Play class="h-4 w-4" />
			{timeUntilStart <= 0 && !autoStart
				? strings.broadcasts.autoStartManualStartBtn
				: strings.broadcasts.startBroadcastBtn}
		</Button>
	{/if}
</div>
