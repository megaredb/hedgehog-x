<script lang="ts">
	import { MessageCircle, SkipForward } from '@lucide/svelte';
	import type { ChatSlowModeSeconds, MuteDurationMinutes, ChatMuteEntry } from '$lib/entities/chat';
	import { Button } from '$lib/shared/ui/button';
	import { resolve } from '$app/paths';
	import { formatDuration, pluralRu } from '$lib/shared/lib/utils';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';
	import BroadcastReplayOfflinePanel from '$lib/features/broadcasts/ui/BroadcastReplayOfflinePanel.svelte';
	import { ReplayBadge } from '$lib/shared/ui/replay-badge';
	import { LiveBadge } from '$lib/shared/ui/live-badge';
	import type { BroadcastReplayOfflineUi } from '$lib/features/downloads';
	import BroadcastInfoAutoStart from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoAutoStart.svelte';
	import BroadcastInfoModeration from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoModeration.svelte';
	import BroadcastInfoMutedUsers from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoMutedUsers.svelte';
	import BroadcastInfoParticipants from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoParticipants.svelte';

	interface Participant {
		id: string;
		name: string;
		image: string | null;
		premium: boolean;
		role?: string;
	}

	interface Props {
		kind: string;
		broadcastTitle?: string;
		hostName?: string | null;
		broadcastDescription?: string | null;
		programCount?: number;
		programDurationSeconds?: number;
		countdownLabel?: string;
		listeners: number;
		viewersCount: number;
		participants: Participant[];
		canManage?: boolean;
		canModerateChat?: boolean;
		currentUserId?: string | null;
		hostUserId?: string | null;
		chatEnabled: boolean;
		slowModeSeconds?: number;
		mutedUsers?: ChatMuteEntry[];
		chatByRecording?: boolean;
		skipReplayPauses?: boolean;
		onSetSkipReplayPauses?: (enabled: boolean) => void;
		autoStart?: boolean;
		scheduledAtLabel?: string;
		className?: string;
		onSetChat: (enabled: boolean) => void;
		onSetSlowMode?: (seconds: ChatSlowModeSeconds) => void;
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onUnmuteUser?: (userId: string) => void;
		onEndBroadcast: () => void;
		onSetAutoStart?: (enabled: boolean) => void;
		hideHeading?: boolean;
		replayOffline?: BroadcastReplayOfflineUi | null;
	}

	let {
		kind,
		broadcastTitle = '',
		hostName = null,
		broadcastDescription = null,
		programCount = 0,
		programDurationSeconds = 0,
		countdownLabel = '',
		listeners,
		viewersCount,
		participants,
		canManage = false,
		canModerateChat = false,
		currentUserId = null,
		hostUserId = null,
		chatEnabled,
		slowModeSeconds = 0,
		mutedUsers = [],
		chatByRecording = $bindable(false),
		skipReplayPauses = false,
		onSetSkipReplayPauses,
		autoStart = true,
		scheduledAtLabel = '',
		className = '',
		onSetChat,
		onSetSlowMode,
		onMuteUser,
		onUnmuteUser,
		onEndBroadcast,
		onSetAutoStart,
		replayOffline = null,
		hideHeading = false
	}: Props = $props();

	const kindLabel = $derived(
		kind === 'scheduled'
			? strings.broadcasts.badgeSoonUpper
			: kind === 'ended'
				? strings.broadcasts.statusEnded
				: ''
	);

	const audienceCount = $derived(
		kind === 'live' || kind === 'scheduled' ? listeners : viewersCount
	);
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 {className}">
	<h2 class={hideHeading ? 'sr-only' : 'text-sm font-bold'}>{strings.broadcasts.infoHeading}</h2>
	{#if broadcastTitle}
		<section class="mt-3 rounded-2xl border border-border/50 bg-muted/20 p-3">
			<div class="flex flex-wrap items-center gap-2">
				{#if kind === 'published'}
					<ReplayBadge />
				{:else if kind === 'live'}
					<LiveBadge />
				{:else if kindLabel}
					<span
						class="inline-flex items-center rounded-full border border-border/60 bg-background/60 px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase"
						>{kindLabel}</span
					>
				{/if}
				{#if hostName}
					<span class="text-xs text-muted-foreground">
						{strings.broadcasts.hostLabel(hostName)}
					</span>
				{/if}
			</div>
			<h3 class="mt-2 text-xl font-extrabold tracking-tight">{broadcastTitle}</h3>
			{#if broadcastDescription}
				<p class="mt-1 text-sm whitespace-pre-line text-muted-foreground">
					{broadcastDescription}
				</p>
			{/if}
			<div
				class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground"
			>
				{#if scheduledAtLabel}<span>{scheduledAtLabel}</span>{/if}
				{#if kind === 'scheduled' && countdownLabel}<span>{countdownLabel}</span>{/if}
				{#if programCount > 0}
					<span>
						{programCount}
						{pluralRu(programCount, ...strings.broadcasts.programChapterForms)}
					</span>
				{/if}
				{#if programDurationSeconds > 0}
					<span>{formatDuration(programDurationSeconds)}</span>
				{/if}
				<a class="font-semibold underline-offset-4 hover:underline" href={resolve('/broadcasts')}
					>← {strings.broadcasts.backToBroadcasts}</a
				>
			</div>
		</section>
	{/if}
	{#if kind === 'scheduled'}
		<BroadcastInfoAutoStart {autoStart} {scheduledAtLabel} {canManage} {onSetAutoStart} />
	{/if}
	{#if canModerateChat && kind !== 'published'}
		<BroadcastInfoModeration {chatEnabled} {slowModeSeconds} {onSetChat} {onSetSlowMode} />
	{/if}
	{#if canManage && kind === 'live'}
		<Button variant="destructive" class="mt-3 w-full lg:hidden" onclick={onEndBroadcast}>
			{strings.broadcasts.endBroadcastFullBtn}
		</Button>
	{/if}
	{#if kind === 'published'}
		<div class="mt-3 grid grid-cols-2 gap-2">
			{#if onSetSkipReplayPauses}
				<label
					class="flex min-w-0 items-center justify-between gap-1.5 rounded-xl border border-border/50 bg-muted/20 px-2.5 py-2 text-[10px]"
				>
					<span class="flex min-w-0 items-center gap-1.5"
						><SkipForward class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />{strings.broadcasts
							.replaySkipPausesLabel}</span
					>
					<Switch
						checked={skipReplayPauses}
						onCheckedChange={onSetSkipReplayPauses}
						aria-label={strings.broadcasts.replaySkipPausesLabel}
					/>
				</label>
			{/if}
			<label
				class="flex min-w-0 items-center justify-between gap-1.5 rounded-xl border border-border/50 bg-muted/20 px-2.5 py-2 text-[10px]"
			>
				<span class="flex min-w-0 items-center gap-1.5"
					><MessageCircle class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />{strings.broadcasts
						.chatByRecordingLabel}</span
				>
				<Switch
					bind:checked={chatByRecording}
					aria-label={strings.broadcasts.chatByRecordingLabel}
				/>
			</label>
		</div>
		{#if replayOffline}
			<BroadcastReplayOfflinePanel {kind} offline={replayOffline} />
		{/if}
	{/if}
	{#if canModerateChat}
		<BroadcastInfoMutedUsers {mutedUsers} {onUnmuteUser} />
	{/if}
	<BroadcastInfoParticipants
		{kind}
		{audienceCount}
		{participants}
		{canModerateChat}
		{currentUserId}
		{hostUserId}
		{mutedUsers}
		{onMuteUser}
		{onUnmuteUser}
	/>
</div>
