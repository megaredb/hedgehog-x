<script lang="ts">
	import type { BroadcastPlaylistItem, BroadcastTimelineSegment } from '$lib/entities/broadcast';
	import { getBroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import BroadcastProgramPanel from '$lib/features/broadcasts/ui/BroadcastProgramPanel.svelte';
	import BroadcastProgressRing from '$lib/features/broadcasts/ui/BroadcastProgressRing.svelte';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';

	interface Props {
		kind: string;
		listeners: number;
		programItems?: BroadcastPlaylistItem[];
		programSegments?: BroadcastTimelineSegment[];
		programLibrary?: PickerBook[];
		programCanEdit?: boolean;
		programCurrentItemId?: string | null;
		programDurationSeconds?: number;
		programElapsedSeconds?: number;
		programCurrentAudioSeconds?: number | null;
		programCanSwitch?: boolean;
		className?: string;
		onSwitchProgramItem?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onAddProgramItems?: (chapterIds: string[]) => boolean | void | Promise<boolean | void>;
		onRemoveProgramItem?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onReorderProgramItems?: (itemIds: string[]) => boolean | void | Promise<boolean | void>;
	}

	let {
		kind,
		listeners,
		programItems = [],
		programSegments = [],
		programLibrary = [],
		programCanEdit = false,
		programCurrentItemId = null,
		programDurationSeconds = 0,
		programElapsedSeconds = 0,
		programCurrentAudioSeconds = null,
		programCanSwitch = false,
		className = '',
		onSwitchProgramItem,
		onAddProgramItems,
		onRemoveProgramItem,
		onReorderProgramItems
	}: Props = $props();

	const programProgress = $derived(
		getBroadcastProgramListenProgress(programItems, programSegments, {
			currentItemId: programCurrentItemId,
			currentAudioSeconds: programCurrentAudioSeconds
		})
	);
	const broadcastDurationSeconds = $derived(
		kind === 'live' ? Math.max(0, programElapsedSeconds) : Math.max(0, programDurationSeconds)
	);
	const durationLabel = $derived(
		kind === 'live'
			? strings.broadcasts.infoDurationLive
			: kind === 'scheduled'
				? strings.broadcasts.infoDurationPlan
				: strings.broadcasts.infoDurationReplay
	);
	const statusLabel = $derived(
		kind === 'live'
			? strings.broadcasts.badgeLiveUpper
			: kind === 'scheduled'
				? strings.broadcasts.badgeSoonUpper
				: kind === 'published'
					? strings.broadcasts.badgeReplayUpper
					: strings.broadcasts.statusEnded
	);
	const statusTone = $derived(
		kind === 'live'
			? 'border-red-500/30 bg-red-500/10 text-red-400'
			: kind === 'scheduled'
				? 'border-warning-500/30 bg-warning-500/10 text-warning-300'
				: 'border-violet-400/30 bg-violet-400/10 text-violet-300'
	);
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 {className}">
	<h2 class="sr-only">{strings.broadcasts.tabProgram}</h2>
	<section
		class="rounded-2xl border border-border/50 bg-linear-to-b from-card/80 to-card/35 p-4"
		aria-label={strings.broadcasts.tabProgram}
	>
		<div class="flex items-center justify-between gap-2">
			<span
				class="inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-bold tracking-widest {statusTone}"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-current"></span>
				{statusLabel}
			</span>
			{#if kind === 'published'}
				<span class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
					{#if programItems.length > 0 && programItems.length <= 12}
						<span class="inline-flex items-center gap-0.5" aria-hidden="true">
							{#each programItems as item (item.id)}
								{@const itemProgress = programProgress.byItemId.get(item.id)}
								<span
									class="h-1.5 w-1.5 rounded-full {itemProgress?.heard
										? 'bg-success-400'
										: 'border border-muted-foreground/40'}"
								></span>
							{/each}
						</span>
					{/if}
					<span
						>{strings.broadcasts.infoHeardChapters(
							programProgress.startedCount,
							programItems.length
						)}</span
					>
				</span>
			{:else if kind === 'live'}
				<span class="text-[10px] text-muted-foreground"
					>{strings.broadcasts.listeningNowLabel} · {listeners}</span
				>
			{:else if kind === 'scheduled'}
				<span class="text-[10px] text-muted-foreground"
					>{strings.broadcasts.listenersOnPage(listeners)}</span
				>
			{/if}
		</div>
		<div class="mt-3">
			<p class="text-[9px] font-bold tracking-widest text-muted-foreground uppercase">
				{strings.broadcasts.infoTotalDuration}
			</p>
			<div class="mt-1.5">
				<p class="text-[26px] leading-none font-extrabold tracking-tight tabular-nums">
					{formatDuration(broadcastDurationSeconds)}
				</p>
				<p class="mt-1 text-[10px] text-muted-foreground">{durationLabel}</p>
			</div>
		</div>
		<div class="mt-3 flex items-center gap-3 border-t border-border/50 pt-3">
			<BroadcastProgressRing
				percent={programProgress.percent}
				size="lg"
				heard={programProgress.listenedSeconds > 0}
			/>
			<div class="min-w-0 flex-1">
				<p class="text-[9px] font-bold tracking-widest text-muted-foreground uppercase">
					{strings.broadcasts.infoListenedHeading}
				</p>
				<p class="mt-0.5 text-[15px] font-bold tabular-nums">
					{formatDuration(programProgress.listenedSeconds)}
					<span class="text-xs font-normal text-muted-foreground">
						из {formatDuration(programProgress.totalSeconds)}</span
					>
				</p>
			</div>
		</div>
	</section>

	<div class="mt-3">
		<BroadcastProgramPanel
			items={programItems}
			currentItemId={programCurrentItemId}
			{kind}
			progress={programProgress}
			canSwitch={programCanSwitch}
			onSwitch={onSwitchProgramItem}
			library={programLibrary}
			canEdit={programCanEdit}
			onAdd={onAddProgramItems}
			onRemove={onRemoveProgramItem}
			onReorder={onReorderProgramItems}
		/>
	</div>
</div>
