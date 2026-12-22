<script lang="ts">
	import { ShieldBan } from '@lucide/svelte';
	import {
		CHAT_SLOW_MODE_OPTIONS,
		isProtectedFromMute,
		type BroadcastChatMuteEntry,
		type BroadcastPlaylistItem,
		type BroadcastTimelineSegment,
		type ChatSlowModeSeconds,
		type MuteDurationMinutes
	} from '$lib/broadcasts/domain';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { strings } from '$lib/constants/strings';
	import BroadcastProgramPanel from './BroadcastProgramPanel.svelte';
	import type { PickerBook } from './chapter-picker-search';

	interface Participant {
		id: string;
		name: string;
		image: string | null;
		role?: string;
	}

	interface Props {
		kind: string;
		listeners: number;
		viewersCount: number;
		participants: Participant[];
		canManage?: boolean;
		currentUserId?: string | null;
		hostUserId?: string | null;
		chatEnabled: boolean;
		slowModeSeconds?: number;
		mutedUsers?: BroadcastChatMuteEntry[];
		chatByRecording?: boolean;
		programItems?: BroadcastPlaylistItem[];
		programSegments?: BroadcastTimelineSegment[];
		programLibrary?: PickerBook[];
		programCanEdit?: boolean;
		programCurrentItemId?: string | null;
		programDurationSeconds?: number;
		programCanSwitch?: boolean;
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
		onSwitchProgramItem?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onAddProgramItems?: (chapterIds: string[]) => boolean | void | Promise<boolean | void>;
		onRemoveProgramItem?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onSetAutoStart?: (enabled: boolean) => void;
	}

	let {
		kind,
		listeners,
		viewersCount,
		participants,
		canManage = false,
		currentUserId = null,
		hostUserId = null,
		chatEnabled,
		slowModeSeconds = 0,
		mutedUsers = [],
		chatByRecording = $bindable(false),
		programItems = [],
		programSegments = [],
		programLibrary = [],
		programCanEdit = false,
		programCurrentItemId = null,
		programDurationSeconds = 0,
		programCanSwitch = false,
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
		onSwitchProgramItem,
		onAddProgramItems,
		onRemoveProgramItem,
		onSetAutoStart
	}: Props = $props();

	let mutePickerUserId = $state<string | null>(null);
	const mutedUserIds = $derived(new Set(mutedUsers.map((entry) => entry.userId)));

	function formatMuteUntil(expiresAt: string | null): string {
		if (!expiresAt) return strings.broadcasts.muteUntilEndOfBroadcast;
		const date = new Date(expiresAt);
		if (Number.isNaN(date.getTime())) return strings.broadcasts.muteTempFallback;
		return strings.broadcasts.muteUntilTime(
			date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
		);
	}
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 {className}">
	<h2 class="text-sm font-bold">{strings.broadcasts.infoHeading}</h2>
	<div class="mt-3">
		<BroadcastProgramPanel
			items={programItems}
			currentItemId={programCurrentItemId}
			{programDurationSeconds}
			{kind}
			canSwitch={programCanSwitch}
			onSwitch={onSwitchProgramItem}
			segments={programSegments}
			library={programLibrary}
			canEdit={programCanEdit}
			onAdd={onAddProgramItems}
			onRemove={onRemoveProgramItem}
		/>
	</div>
	<div class="mt-3 grid grid-cols-2 gap-2">
		<div class="rounded-xl border border-border/50 bg-muted/30 p-3">
			<p class="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
				{strings.broadcasts.statusHeading}
			</p>
			<p class="mt-1 flex items-center gap-1 text-sm font-bold">
				{#if kind === 'live'}<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500"></span>
					{strings.broadcasts.badgeLiveUpper}{:else if kind === 'scheduled'}{strings.broadcasts
						.badgeSoonUpper}{:else}{strings.broadcasts.badgeReplayUpper}{/if}
			</p>
		</div>
		<div class="rounded-xl border border-border/50 bg-muted/30 p-3">
			<p class="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
				{kind === 'live'
					? strings.broadcasts.listeningNowLabel
					: kind === 'scheduled'
						? strings.broadcasts.onPageNowLabel
						: strings.broadcasts.listenedTotalLabel}
			</p>
			<p class="mt-1 text-sm font-bold">
				{kind === 'live' || kind === 'scheduled' ? listeners : viewersCount}
			</p>
		</div>
	</div>
	{#if kind === 'scheduled'}
		<div class="mt-3 rounded-xl border border-border/50 bg-muted/30 p-3">
			<div class="flex items-center justify-between gap-2">
				<div class="min-w-0">
					<p class="text-xs font-medium">{strings.broadcasts.autoStartLabel}</p>
					<p class="mt-0.5 text-[10px] text-muted-foreground">
						{autoStart
							? strings.broadcasts.autoStartDescOn(scheduledAtLabel || '—')
							: strings.broadcasts.autoStartDescOff}
					</p>
				</div>
				{#if canManage && onSetAutoStart}
					<Switch
						checked={autoStart}
						onCheckedChange={onSetAutoStart}
						aria-label={strings.broadcasts.autoStartLabel}
					/>
				{:else}
					<span
						class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
						>{autoStart
							? strings.broadcasts.autoStartStatusOn
							: strings.broadcasts.autoStartStatusOff}</span
					>
				{/if}
			</div>
		</div>
	{/if}
	{#if canManage && kind !== 'published'}
		<label
			class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-xs"
		>
			<span>{strings.broadcasts.broadcastChatAria}</span>
			<Switch
				checked={chatEnabled}
				onCheckedChange={onSetChat}
				aria-label={strings.broadcasts.broadcastChatAria}
			/>
		</label>
		{#if onSetSlowMode}
			<div class="mt-2 rounded-xl border border-border/50 bg-muted/30 p-3">
				<div class="flex items-center justify-between gap-2 text-xs">
					<span class="font-medium">{strings.broadcasts.slowModeLabel}</span>
					<span class="text-[10px] text-muted-foreground">
						{slowModeSeconds > 0 ? `${slowModeSeconds} с` : strings.broadcasts.offLabel}
					</span>
				</div>
				<div class="mt-2 flex flex-wrap gap-1">
					{#each CHAT_SLOW_MODE_OPTIONS as seconds (seconds)}
						<button
							type="button"
							class="rounded-md px-2 py-1 text-[11px] font-medium transition {slowModeSeconds ===
							seconds
								? 'bg-primary text-primary-foreground'
								: 'bg-background/70 text-muted-foreground hover:bg-muted hover:text-foreground'}"
							onclick={() => onSetSlowMode(seconds)}
						>
							{seconds === 0 ? strings.broadcasts.offLabel : `${seconds} с`}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	{/if}
	{#if canManage && kind === 'live'}
		<Button variant="destructive" class="mt-3 w-full lg:hidden" onclick={onEndBroadcast}>
			{strings.broadcasts.endBroadcastFullBtn}
		</Button>
	{/if}
	{#if kind === 'published'}
		{#if onSetSkipReplayPauses}
			<label
				class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-xs"
			>
				<span>{strings.broadcasts.replaySkipPausesLabel}</span>
				<Switch
					checked={skipReplayPauses}
					onCheckedChange={onSetSkipReplayPauses}
					aria-label={strings.broadcasts.replaySkipPausesLabel}
				/>
			</label>
		{/if}
		<label
			class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-xs"
		>
			<span>{strings.broadcasts.chatByRecordingLabel}</span>
			<Switch bind:checked={chatByRecording} aria-label={strings.broadcasts.chatByRecordingLabel} />
		</label>
	{/if}

	{#if canManage && mutedUsers.length > 0}
		<div class="mt-4">
			<div class="flex items-center justify-between gap-2">
				<h3 class="text-xs font-bold">{strings.broadcasts.mutedInChatHeading}</h3>
				<span
					class="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300"
				>
					{mutedUsers.length}
				</span>
			</div>
			<div class="mt-2 space-y-1.5">
				{#each mutedUsers as entry (entry.userId)}
					<div
						class="flex items-center justify-between gap-2 rounded-lg border border-border/40 bg-muted/20 px-2.5 py-1.5"
					>
						<div class="min-w-0 flex-1">
							<p class="truncate text-xs font-medium">{entry.name}</p>
							<p class="text-[10px] text-muted-foreground">{formatMuteUntil(entry.expiresAt)}</p>
						</div>
						{#if onUnmuteUser}
							<Button
								type="button"
								variant="outline"
								size="sm"
								class="h-7 shrink-0 px-2 text-[11px]"
								onclick={() => onUnmuteUser(entry.userId)}
							>
								{strings.broadcasts.unmuteShortBtn}
							</Button>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="mt-4 flex items-center justify-between gap-2">
		<h3 class="text-xs font-bold">
			{kind === 'live'
				? strings.broadcasts.onBroadcastTab
				: kind === 'scheduled'
					? strings.broadcasts.inChatTab
					: strings.broadcasts.listenedTab}
		</h3>
		<span class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
			>{participants.length}</span
		>
	</div>
	<div class="mt-2 space-y-1">
		{#each participants as participant (participant.id)}
			{@const isMuted = mutedUserIds.has(participant.id)}
			{@const canMuteParticipant = Boolean(
				canManage &&
				onMuteUser &&
				participant.id !== currentUserId &&
				!isProtectedFromMute(participant.id, participant.role, hostUserId)
			)}
			<div class="rounded-lg px-2 py-1.5 hover:bg-muted/40">
				<div class="flex items-center gap-2">
					<span
						class="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-bold"
						>{participant.name.charAt(0).toUpperCase()}{#if participant.image}<img
								src={participant.image}
								alt=""
								class="absolute inset-0 h-full w-full object-cover"
								loading="lazy"
								onerror={(event) => event.currentTarget.remove()}
							/>{/if}</span
					>
					<span class="min-w-0 flex-1 truncate text-xs">{participant.name}</span>
					{#if canManage && isMuted}
						<span
							class="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-300"
						>
							{strings.broadcasts.mutedBadge}
						</span>
						{#if onUnmuteUser}
							<Button
								type="button"
								variant="outline"
								size="sm"
								class="h-6 shrink-0 px-2 text-[10px]"
								onclick={() => onUnmuteUser(participant.id)}
							>
								{strings.broadcasts.unmuteShortBtn}
							</Button>
						{/if}
					{:else if canMuteParticipant}
						<button
							type="button"
							class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition {mutePickerUserId ===
							participant.id
								? 'bg-amber-500/15 text-amber-500'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
							onclick={() =>
								(mutePickerUserId = mutePickerUserId === participant.id ? null : participant.id)}
							title={strings.broadcasts.muteInChatTitle}
							aria-label={strings.broadcasts.muteUserAria(participant.name)}
							aria-expanded={mutePickerUserId === participant.id}
						>
							<ShieldBan class="h-3.5 w-3.5" />
						</button>
					{/if}
				</div>
				{#if canMuteParticipant && !isMuted && mutePickerUserId === participant.id}
					<div class="mt-1.5 flex flex-wrap items-center gap-1 pl-10 text-[10px]">
						<button
							type="button"
							class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
							onclick={() => {
								mutePickerUserId = null;
								onMuteUser?.(participant.id, 5, participant.name);
							}}
						>
							{strings.broadcasts.mute5Min}
						</button>
						<button
							type="button"
							class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
							onclick={() => {
								mutePickerUserId = null;
								onMuteUser?.(participant.id, 15, participant.name);
							}}
						>
							{strings.broadcasts.mute15Min}
						</button>
						<button
							type="button"
							class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
							onclick={() => {
								mutePickerUserId = null;
								onMuteUser?.(participant.id, null, participant.name);
							}}
						>
							{strings.broadcasts.muteUntilEnd}
						</button>
					</div>
				{/if}
			</div>
		{:else}
			<p class="py-6 text-center text-xs text-muted-foreground">
				{strings.broadcasts.nobodyHereYet}
			</p>
		{/each}
	</div>
</div>
