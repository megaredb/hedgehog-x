<script lang="ts">
	import { Pause } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/cn';
	import { formatCacheBytes, formatEta } from '$lib/shared/lib/utils';
	import FloatingNotice from './FloatingNotice.svelte';
	import { offlineWarmPercent, type OfflineWarmState } from './route-shell';

	let {
		state,
		label,
		onResume,
		onPause,
		class: className = ''
	}: {
		state: OfflineWarmState;
		label: string;
		onResume: () => void;
		onPause: () => void;
		class?: string;
	} = $props();

	const percent = $derived(offlineWarmPercent(state));
</script>

<FloatingNotice
	class={cn(
		'pointer-events-none fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-110 w-[min(92vw,26rem)] -translate-x-1/2 border-border/70 px-4 py-3 backdrop-blur-md',
		className
	)}
	role="status"
	aria-live="polite"
>
	<div class="mb-2 flex items-start justify-between gap-3 text-xs">
		<div class="min-w-0">
			<p class="truncate font-semibold">{strings.layout.offlineSavingTitle}</p>
			<p class="truncate text-[11px] text-muted-foreground">
				{state.paused ? strings.layout.offlineSavingPaused : label}
			</p>
		</div>
		<div class="pointer-events-auto -mt-1 -mr-1 flex shrink-0 items-center gap-1">
			{#if state.paused}
				<button
					type="button"
					class="rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90"
					onclick={onResume}
				>
					{strings.layout.offlineSavingResume}
				</button>
			{/if}
			<button
				type="button"
				class="flex h-8 w-8 items-center justify-center rounded-full text-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
				onclick={onPause}
				aria-label={strings.layout.offlineSavingPauseAria}
			>
				<Pause class="h-4 w-4" aria-hidden="true" />
			</button>
		</div>
	</div>
	<div class="h-1.5 overflow-hidden rounded-full bg-muted">
		<div
			class="h-full rounded-full bg-primary transition-[width] duration-300"
			style="width: {percent}%"
		></div>
	</div>
	<div
		class="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground"
	>
		<span>{strings.layout.offlineSavingObjects(state.completed, state.total)}</span>
		<span>
			{formatCacheBytes(state.bytesDone)} / {formatCacheBytes(state.bytesTotal)}
		</span>
		<span>{formatEta(state.etaSeconds)}</span>
	</div>
	<p class="mt-1 text-[10px] text-muted-foreground">
		{strings.layout.offlineSavingContinuePrefix}
		<a class="pointer-events-auto underline underline-offset-2" href={resolve('/settings')}
			>{strings.layout.offlineSavingContinueLink}</a
		>.
	</p>
</FloatingNotice>
